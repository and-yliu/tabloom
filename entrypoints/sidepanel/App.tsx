import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { closeDuplicateTabs, currentTabs, focusTab, load, openWorkspacePage, planDuplicateClose, save, restore, subscribeToCurrentTabs, subscribeToWorkspaces, tabSnapshot, uniqueTabs, withoutSavedTab, type LiveWindow, type ResumeContext, type Workspace, type SavedTab } from '../../services/workspaces';
import { searchWorkspaces } from '../../services/workspaceSearch';
import { safeUrl } from '../../services/workspaces';
import WorkspaceContext from './WorkspaceContext';
import { summarizeSession } from '../../services/organize';
import LiveTabs, { type LiveSelection } from './LiveTabs';
import OrganizeReview from './OrganizeReview';
import WorkspaceSuggestions from './WorkspaceSuggestions';
import SavedTabRow from './SavedTabRow';
import Blocklist from './Blocklist';
import ContextActions, { contextPosition, type ContextPosition } from '../workspace/ContextActions';
import ResizeHandle from '../workspace/ResizeHandle';
import TabIcon from '../workspace/TabIcon';
import LibraryView from '../workspace/LibraryView';
import WorkspaceAppearanceControls, { WorkspaceMarker } from '../workspace/WorkspaceAppearance';
import { inspectorLimits, loadWorkspaceView, saveWorkspaceView, sidebarLimits, type TabOrder } from '../workspace/preferences';

const savedTabDragType = 'application/x-tabloom-saved-tab';

type TabLocation = { workspaceId: string; index: number; tab: SavedTab };
type ContextTarget = { position: ContextPosition; workspaceId: string; tab?: TabLocation };

function tabDomain(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

export default function App({ fullPage = false }: { fullPage?: boolean }) {
  const [items,setItems] = useState<Workspace[]>([]);
  const [liveWindow, setLiveWindow] = useState<LiveWindow>({ tabs: [], groups: [] });
  const { tabs } = liveWindow;
  const [name,setName] = useState(''); const [query,setQuery] = useState('');
  const [editing,setEditing] = useState<string|null>(null);
  const [message,setMessage] = useState(''); const [ready,setReady] = useState(false); const [busy,setBusy] = useState(false);
  const [expanded,setExpanded] = useState<string[]>([]);
  const running = useRef(false);
  const draggedTab = useRef<TabLocation | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [reviewTabs, setReviewTabs] = useState<SavedTab[] | null>(null);
  const [destination, setDestination] = useState<{ kind: 'window' | 'blocked' | 'settings' | 'all' | 'recent' } | { kind: 'workspace'; id: string } | null>(null);
  const [inspector, setInspector] = useState(true);
  const [view, setView] = useState(loadWorkspaceView);
  const { gridView, sidebarWidth, inspectorWidth, tabOrder, theme } = view;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectedTab, setInspectedTab] = useState<TabLocation | null>(null);
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const desktopNav = useRef<HTMLElement>(null);
  const selectionIndicator = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (fullPage) saveWorkspaceView(view);
  }, [fullPage, view]);

  useEffect(() => {
    if (!fullPage) return;
    function search(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (!searchDialog.current?.open) searchDialog.current?.showModal();
    }
    window.addEventListener('keydown', search);
    return () => window.removeEventListener('keydown', search);
  }, [fullPage]);
  const summaries = useMemo(() => new Map(items.map(workspace => [
    workspace.id, summarizeSession(workspace.tabs),
  ])), [items]);

  useEffect(() => {
    let active = true;
    let storageChanged = false;
    const unsubscribeWorkspaces = subscribeToWorkspaces(value => {
      storageChanged = true;
      setItems(value);
      setReady(true);
    });
    void load().then(value => {
      if (active && !storageChanged) {
        setItems(value);
        setReady(true);
      }
    }).catch(error => {
      if (active) setMessage(String(error));
    });

    const unsubscribe = subscribeToCurrentTabs(setLiveWindow, error => setMessage(String(error)));
    return () => {
      active = false;
      unsubscribe();
      unsubscribeWorkspaces();
    };
  }, []);

  function closeDuplicates() {
    void run(async () => {
      const plan = await planDuplicateClose();
      if (!plan) {
        setMessage('No duplicate tabs to close in this window.');
        return;
      }
      const count = plan.tabs.length;
      const label = `${count} duplicate ${count === 1 ? 'tab' : 'tabs'}`;
      if (!confirm(`Close ${label} in this window? Active and pinned tabs stay open. Unsaved changes in closed tabs may be lost.`)) return;
      await closeDuplicateTabs(plan);
      setMessage(`Closed ${label}.`);
    });
  }

  function startReview() {
    void run(async () => {
      const snapshot = await currentTabs();
      if (!snapshot.length) throw new Error('Open a web page in this window to organize it.');
      setReviewTabs(snapshot.map(tabSnapshot));
    });
  }

  async function saveTabsToWorkspace(selected: SavedTab[], name: string, destinationId: string, skipDuplicates: boolean) {
    const destination = items.find(workspace => workspace.id === destinationId);
    if (destinationId && !destination) throw new Error('Choose an available workspace.');
    const snapshots = selected.map(tabSnapshot);
    const toSave = skipDuplicates ? uniqueTabs(snapshots, destination?.tabs) : snapshots;
    if (!toSave.length) throw new Error('These URLs are already saved in the destination.');

    const workspace = {
      ...destination,
      id: destination?.id ?? crypto.randomUUID(),
      name: destination?.name ?? name,
      tabs: [...(destination?.tabs ?? []), ...toSave],
      updatedAt: Date.now(),
    };
    await commit(destination ? items.map(item => item === destination ? workspace : item) : [workspace, ...items]);
    setQuery('');
    setMessage(`Saved ${toSave.length} ${toSave.length === 1 ? 'tab' : 'tabs'} to ${workspace.name}.`);
  }

  function saveSelection(selection: LiveSelection) {
    return run(async () => {
      const latest = await currentTabs();
      const requested = new Map(selection.tabs.map(tab => [tab.id, tab.url]));
      const matched = latest.filter(tab => requested.get(tab.id) === tab.url);
      const groupChanged = selection.groupId !== undefined &&
        latest.filter(tab => tab.groupId === selection.groupId).some(tab => requested.get(tab.id) !== tab.url);
      if (groupChanged || matched.length !== requested.size ||
          matched.some(tab => selection.groupId !== undefined && tab.groupId !== selection.groupId)) {
        throw new Error('The open tabs changed. Review your selection and try again.');
      }
      await saveTabsToWorkspace(matched, selection.name, selection.destinationId, selection.skipDuplicates);
    });
  }

  function acceptSuggestion(tab: SavedTab, destination: Workspace) {
    void run(async () => {
      await commit(items.map(workspace => workspace.id === destination.id ? {
        ...workspace, updatedAt: Date.now(), tabs: [...workspace.tabs, tabSnapshot(tab)],
      } : workspace));
      setMessage(`Saved to ${destination.name}.`);
    });
  }

  async function run(fn:()=>Promise<void>) {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await fn();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function commit(next: Workspace[]) {
    const latest = await save(next, items);
    if (latest) {
      setItems(latest);
      if (editing && !latest.some(workspace => workspace.id === editing)) {
        setEditing(null);
        setName('');
      }
      throw new Error('Workspaces changed in another panel. Review the latest changes and try again.');
    }
    setItems(next);
  }
  function saveContext(workspace: Workspace, expected: ResumeContext, next: ResumeContext) {
    return run(async () => {
      if (workspace.note !== expected.note || workspace.startingUrl !== expected.startingUrl) {
        throw new Error('This resume context changed in another view. Cancel and reopen the editor to review it.');
      }
      const startingUrl = next.startingUrl || undefined;
      if (startingUrl && !workspace.tabs.some(tab => tab.url === startingUrl)) {
        throw new Error('Choose a starting tab that is still in the workspace.');
      }
      const updated = { ...workspace };
      delete updated.note;
      delete updated.startingUrl;
      if (next.note?.trim()) updated.note = next.note.trim();
      if (startingUrl) updated.startingUrl = startingUrl;
      updated.updatedAt = Date.now();
      await commit(items.map(item => item === workspace ? updated : item));
      setMessage('Resume context saved.');
    });
  }

  async function deleteWorkspace(workspace: Workspace) {
    if (!confirm(`Delete ${workspace.name}?`)) return;

    await run(async () => {
      await commit(items.filter(item => item.id !== workspace.id));
      setExpanded(ids => ids.filter(id => id !== workspace.id));
      if (editing === workspace.id) {
        setEditing(null);
        setName('');
      }
      setMessage('Workspace deleted.');
    });
  }

  function removeTab(location: TabLocation) {
    void run(async () => {
      const workspace = items.find(item => item.id === location.workspaceId);
      if (!workspace || workspace.tabs[location.index] !== location.tab) {
        throw new Error('This saved tab or workspace has changed. Review it and try again.');
      }

      if (!confirm(`Remove “${location.tab.title}” from “${workspace.name}”? Any open browser tab will stay open.`)) return;

      const updated = withoutSavedTab(workspace, location.index, Date.now());
      await commit(items.map(item => item === workspace ? updated : item));
      setMessage(`Removed tab from ${workspace.name}.`);
    });
  }

  function moveTab(location: TabLocation, destinationId: string) {
    if (location.workspaceId === destinationId) return;

    void run(async () => {
      const source = items.find(workspace => workspace.id === location.workspaceId);
      const destination = items.find(workspace => workspace.id === destinationId);
      if (!source || !destination || source.tabs[location.index] !== location.tab) {
        throw new Error('This saved tab or workspace has changed. Try moving it again.');
      }

      const updatedAt = Date.now();
      const next = items.map(workspace => {
        if (workspace === source) {
          return withoutSavedTab(source, location.index, updatedAt);
        }
        if (workspace === destination) {
          return { ...workspace, updatedAt, tabs: [...destination.tabs, location.tab] };
        }
        return workspace;
      });

      await commit(next);
      setExpanded(ids => ids.includes(destinationId) ? ids : [...ids, destinationId]);
      setMessage(`Moved to ${destination.name}.`);
    });
  }

  function endDrag() {
    draggedTab.current = null;
    setDropTarget(null);
  }

  function canDrop(event: DragEvent<HTMLElement>, workspaceId: string) {
    return !running.current && draggedTab.current &&
      draggedTab.current.workspaceId !== workspaceId &&
      event.dataTransfer.types.includes(savedTabDragType);
  }

  const results = useMemo(() => searchWorkspaces(items, query), [items, query]);
  const searching = !!query.trim();
  const selected = destination?.kind === 'workspace'
    ? items.find(item => item.id === destination.id)
    : destination === null ? items[0] : undefined;
  const visible = fullPage ? selected ? [{ workspace: selected, tabs: selected.tabs }] : [] : results;
  const showWindow = !selected && (destination === null || destination.kind === 'window' || destination.kind === 'workspace');

  useLayoutEffect(() => {
    const indicator = selectionIndicator.current;
    const nav = desktopNav.current;
    const active = nav?.querySelector<HTMLElement>('button[aria-current="page"]');
    if (!indicator || !nav || !active || !sidebarOpen) return;

    function update() {
      if (!indicator || !active) return;
      indicator.style.translate = `0 ${active.offsetTop}px`;
      indicator.style.height = `${active.offsetHeight}px`;
      indicator.dataset.positioned = 'true';
    }

    update();
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    observer.observe(active);
    return () => observer.disconnect();
  }, [destination, items, selected, sidebarOpen, tabs.length]);

  function navigate(next: typeof destination) {
    setDestination(next);
    setContextTarget(null);
    setInspectedTab(null);
    setEditing(null);
    setName('');
  }

  function startRename(workspace: Workspace) {
    setEditing(workspace.id);
    setName(workspace.name);
    if (fullPage) requestAnimationFrame(() => nameInput.current?.select());
  }

  function startNewWorkspace() {
    navigate({ kind: 'window' });
    requestAnimationFrame(() => nameInput.current?.focus());
  }

  function saveWindowTo(workspace: Workspace) {
    void run(async () => {
      const latest = await currentTabs();
      if (!latest.length) throw new Error('Open a web page in this window to save it.');
      await saveTabsToWorkspace(latest, workspace.name, workspace.id, true);
    });
  }

  function resumeWorkspace(workspace: Workspace) {
    void run(async () => {
      const result = await restore(workspace);
      setMessage(result === 'opened' ? 'Opened in a new window.' : 'Opened in a new window. The starting tab could not be focused.');
    });
  }

  function inspectTab(location: TabLocation) {
    setInspectedTab(location);
    setInspector(true);
    if (window.matchMedia('(max-width: 959px)').matches) {
      requestAnimationFrame(() => document.getElementById('selected-tab-details')?.focus());
    }
  }

  function copyUrl(url: string) {
    void run(async () => {
      await navigator.clipboard.writeText(url);
      setMessage('Copied URL.');
    });
  }

  const contextWorkspace = items.find(item => item.id === contextTarget?.workspaceId);
  const menuTab = contextTarget?.tab;
  const commandSearch = query.trim().toLowerCase();
  const commands = [
    { label: 'Create workspace', icon: '+', run: startNewWorkspace, disabled: !ready || busy },
    {
      label: selected ? `Save window tabs to ${selected.name}` : 'Save window tabs as a workspace',
      icon: '↳',
      run: selected ? () => saveWindowTo(selected) : startNewWorkspace,
      disabled: !ready || busy || !tabs.length,
    },
    { label: 'Open Current window', icon: '▣', run: () => navigate({ kind: 'window' }) },
    { label: 'Open All tabs', icon: '▦', run: () => navigate({ kind: 'all' }) },
    { label: 'Open Recent workspaces', icon: '◷', run: () => navigate({ kind: 'recent' }) },
    { label: 'Open Settings', icon: '⚙', run: () => navigate({ kind: 'settings' }) },
  ].filter(command => commandSearch.split(/\s+/).every(word => command.label.toLowerCase().includes(word)));

  const searchInput = <input className="search" type="search" aria-label="Search workspaces and tabs"
    placeholder="Search workspaces, tabs, or notes…" value={query} onChange={event => setQuery(event.target.value)} />;

  const nameForm = <form className="workspaceNameForm" onSubmit={event => {
    event.preventDefault();
    const title = name.trim();
    if (!ready || busy || !title) return;
    void run(async () => {
      if (editing) {
        await commit(items.map(item => item.id === editing ? { ...item, name: title, updatedAt: Date.now() } : item));
        setEditing(null);
      } else {
        const latest = await currentTabs();
        const workspace = { id: crypto.randomUUID(), name: title, tabs: latest.map(tabSnapshot), updatedAt: Date.now() };
        await commit([workspace, ...items]);
        if (fullPage) setDestination({ kind: 'workspace', id: workspace.id });
      }
      setName('');
      setMessage('Workspace saved.');
    });
  }}><input ref={nameInput} aria-label="Workspace name" placeholder="Workspace name" value={name} onChange={event => setName(event.target.value)} />
    <button className="primary" disabled={!ready || busy || !name.trim()}>{editing ? 'Rename' : 'Save tabs'}</button>
    {editing && <button type="button" onClick={() => { setEditing(null); setName(''); }}>Cancel</button>}
  </form>;
  return <main className={fullPage ? `fullWorkspacePage${sidebarOpen ? '' : ' sidebarCollapsed'}` : undefined}
    data-theme={fullPage ? theme : undefined}
    style={fullPage ? { '--sidebar-width': `${sidebarWidth}px`, '--inspector-width': `${inspectorWidth}px` } as CSSProperties : undefined}>
  <header>
    <div className="brand"><span className="logo">✳</span><div><h1>Tabloom</h1><p>{fullPage ? 'Your browsing, thoughtfully arranged.' : 'A little space for everything.'}</p></div></div>
    {fullPage ? <button aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'} aria-expanded={sidebarOpen}
      title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'} onClick={() => setSidebarOpen(value => !value)}>☰</button> :
      <button type="button" onClick={() => void run(async () => { await openWorkspacePage(); })}>Open full page ↗</button>}
  </header>
  {fullPage ? <>
    <button className="desktopSearch" onClick={() => searchDialog.current?.showModal()}>Search <kbd>⌘ K</kbd></button>
    <nav ref={desktopNav} className="desktopNav" id="workspace-navigation" aria-label="Tabloom">
      <span ref={selectionIndicator} className="desktopNavIndicator" aria-hidden="true" />
      <button aria-current={showWindow ? 'page' : undefined} onClick={() => navigate({ kind: 'window' })}>▣ <span>Current window</span><small>{tabs.length}</small></button>
      <button aria-current={destination?.kind === 'blocked' ? 'page' : undefined} onClick={() => navigate({ kind: 'blocked' })}>⊘ <span>Blocked websites</span></button>
      <button aria-current={destination?.kind === 'all' ? 'page' : undefined} onClick={() => navigate({ kind: 'all' })}>▦ <span>All tabs</span></button>
      <button aria-current={destination?.kind === 'recent' ? 'page' : undefined} onClick={() => navigate({ kind: 'recent' })}>◷ <span>Recent</span></button>
      <div className="navHeading"><span>Workspaces</span><button aria-label="New workspace" title="Save this window as a workspace" onClick={startNewWorkspace}>+</button></div>
      {items.map(item => <button key={item.id} aria-current={selected === item ? 'page' : undefined}
        aria-haspopup="menu"
        className={dropTarget === item.id ? 'navDrop' : undefined}
        onClick={() => navigate({ kind: 'workspace', id: item.id })}
        onContextMenu={event => setContextTarget({ position: contextPosition(event), workspaceId: item.id })}
        onDragOver={event => {
          if (!canDrop(event, item.id)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          setDropTarget(item.id);
        }}
        onDragLeave={() => setDropTarget(null)}
        onDrop={event => {
          if (!canDrop(event, item.id)) return;
          event.preventDefault();
          const location = draggedTab.current;
          endDrag();
          if (location) moveTab(location, item.id);
        }}>
        <WorkspaceMarker workspace={item} /><span>{item.name}</span><small>{item.tabs.length}</small>
      </button>)}
      <button className="desktopSettingsLink" aria-current={destination?.kind === 'settings' ? 'page' : undefined}
        onClick={() => navigate({ kind: 'settings' })}>⚙ <span>Settings</span></button>
    </nav>
    {sidebarOpen && <ResizeHandle label="Resize sidebar" controls="workspace-navigation" edge="right"
      width={sidebarWidth} {...sidebarLimits} onResize={width => setView(value => ({ ...value, sidebarWidth: width }))} />}
    <dialog ref={searchDialog} className="searchPalette" aria-label="Search Tabloom"
      onClose={() => setQuery('')}
      onKeyDown={event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter') return;
        const input = event.currentTarget.querySelector<HTMLInputElement>('input[type="search"]');
        const results = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('.paletteResults :is(button:not(:disabled), a)'));
        if (!results.length) return;
        if (event.key === 'Enter') {
          if (event.nativeEvent.isComposing) return;
          const activeResult = results.find(result => result === event.target);
          const result = activeResult ?? (event.target === input && query.trim() ? results[0] : undefined);
          if (!result) return;
          event.preventDefault();
          result.click();
          return;
        }
        const current = results.findIndex(result => result === event.target);
        if (event.target !== input && current === -1) return;
        event.preventDefault();
        if (event.key === 'ArrowDown') {
          results[(current + 1) % results.length].focus();
        } else if (current === 0) {
          input?.focus();
        } else {
          results[current < 0 ? results.length - 1 : current - 1].focus();
        }
      }}>
      <div className="heading">{searchInput}<button onClick={() => searchDialog.current?.close()}>Close</button></div>
      <div className="paletteResults">
        {results.map(({ workspace, tabs: matches }) => <div key={workspace.id}>
          <button onClick={() => { navigate({ kind: 'workspace', id: workspace.id }); searchDialog.current?.close(); }}>{workspace.name}</button>
          {searching && matches.filter(tab => safeUrl(tab.url)).map((tab, index) =>
            <a key={index} href={tab.url} target="_blank" rel="noreferrer">{tab.title}</a>)}
        </div>)}
        {commands.length > 0 && <div className="paletteCommands">
          <h2>Quick actions</h2>
          {commands.map(command => <button key={command.label} disabled={command.disabled} onClick={() => {
            searchDialog.current?.close();
            command.run();
          }}><span aria-hidden="true">{command.icon}</span>{command.label}</button>)}
        </div>}
        {!results.length && !commands.length && <p className="muted">{ready ? 'No matching workspaces, tabs, or actions.' : 'Loading…'}</p>}
      </div>
    </dialog>
  </> : searchInput}
  <div className="workspaceLayout">
  {fullPage && (destination?.kind === 'all' || destination?.kind === 'recent') &&
    <LibraryView kind={destination.kind} workspaces={items} ready={ready} onShowWorkspace={(workspace, index) => {
      navigate({ kind: 'workspace', id: workspace.id });
      if (index !== undefined) inspectTab({ workspaceId: workspace.id, index, tab: workspace.tabs[index] });
    }} />}
  {fullPage && destination?.kind === 'settings' && <section className="desktopUtility">
    <div className="workspaceToolbar heading"><h2>Settings</h2></div>
    <fieldset className="desktopThemeOptions">
      <legend>Appearance</legend>
      {(['system', 'light', 'dark'] as const).map(choice => <label key={choice}>
        <input type="radio" name="workspace-theme" value={choice} checked={theme === choice}
          onChange={() => setView(value => ({ ...value, theme: choice }))} />
        <span>{choice === 'system' ? 'System' : choice === 'light' ? 'Light' : 'Dark'}</span>
      </label>)}
    </fieldset>
  </section>}
  {fullPage && destination?.kind === 'blocked' && <section className="desktopUtility">
    <div className="workspaceToolbar heading"><h2>Blocked websites</h2></div>
    <Blocklist standalone />
  </section>}
  <div className="windowTools" hidden={fullPage && !showWindow}>
  <section><div className="heading currentWindowHeading"><h2>Current window</h2></div><p className="muted">{tabs.length} web tabs · Save them as a workspace.</p>
  <div className="actions">
    <button disabled={!ready || busy || !!reviewTabs} onClick={startReview}>Organize current window</button>
    <button disabled={busy} onClick={closeDuplicates}>Close duplicate tabs</button>
  </div>
  {!fullPage && <Blocklist />}
  {(!fullPage || showWindow) && nameForm}
  <LiveTabs window={liveWindow} workspaces={items} disabled={!ready || busy}
    onFocus={tab => void run(() => focusTab(tab))} onSave={saveSelection} />
  {ready && <WorkspaceSuggestions tabs={tabs} workspaces={items} busy={busy} onAccept={acceptSuggestion} />}
  </section>
  {reviewTabs && <OrganizeReview tabs={reviewTabs} workspaces={items} busy={busy}
    onSave={(selected, name, destinationId) => run(() => saveTabsToWorkspace(selected, name, destinationId, true))} onCancel={() => setReviewTabs(null)} />}
  </div>
  <section className="savedWorkspaces" hidden={fullPage && !selected}>
  {fullPage ? <div className="heading workspaceToolbar"><h2>{selected?.name}</h2>
    <div className="desktopViewControls">
      <button aria-pressed={gridView} onClick={() => setView(value => ({ ...value, gridView: !value.gridView }))}>Grid</button>
      <button aria-pressed={inspector} onClick={() => setInspector(value => !value)}>Details</button>
    </div>
  </div> : <><div className="heading"><h2>Workspaces</h2><span className="muted">{items.length}</span></div>
    {!ready && <p>Loading…</p>}
    {ready && !items.length && <div className="empty">Your workspaces will live here. Save your first session above.</div>}
    {ready && items.length > 0 && !results.length && <p className="muted">No matching workspaces.</p>}
  </>}
  <div className="workspaceCards">{visible.map(({ workspace: w, tabs: matchedTabs }) => {
    const matched = new Set(matchedTabs);
    const rows = w.tabs.flatMap((tab, index) => matched.has(tab) ? [{ tab, index }] : []);
    if (fullPage && tabOrder !== 'saved') {
      rows.sort((a, b) => (tabOrder === 'domain' ? tabDomain(a.tab.url).localeCompare(tabDomain(b.tab.url)) : 0)
        || a.tab.title.localeCompare(b.tab.title) || a.index - b.index);
    }
    const firstRow = rows[0];
    const detail = inspectedTab?.workspaceId === w.id && w.tabs[inspectedTab.index] === inspectedTab.tab
      ? inspectedTab : firstRow ? { workspaceId: w.id, ...firstRow } : null;
    return <article
      key={w.id}
      className={dropTarget === w.id ? 'dropTarget' : undefined}
      onDragOver={event => {
        if (!canDrop(event, w.id)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setDropTarget(w.id);
      }}
      onDragLeave={event => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDropTarget(id => id === w.id ? null : id);
      }}
      onDrop={event => {
        if (!canDrop(event, w.id)) return;
        event.preventDefault();
        const location = draggedTab.current;
        endDrag();
        if (location) moveTab(location, w.id);
      }}
    >
    {fullPage && <div className="desktopWorkspaceHeader">
      <div>
        <h3>{w.name}</h3>
        <p className="muted">{w.tabs.length} {w.tabs.length === 1 ? 'tab' : 'tabs'} · Updated {new Date(w.updatedAt).toLocaleDateString()}</p>
      </div>
      <button className="primary" disabled={busy || !w.tabs.length} onClick={() => resumeWorkspace(w)}>Restore ↗</button>
    </div>}
    <div className="heading">{fullPage ? <h3>Saved tabs</h3> : <button className="workspaceTitle" onClick={()=>setExpanded(v=>v.includes(w.id)?v.filter(id=>id!==w.id):[...v,w.id])} aria-expanded={expanded.includes(w.id)||searching}>{w.name}</button>}<span className="muted">{w.tabs.length} {fullPage ? w.tabs.length === 1 ? 'item' : 'items' : 'tabs'}</span></div>
    {!fullPage && summaries.get(w.id) && <p className="muted sessionSummary">{summaries.get(w.id)}</p>}
    {fullPage ? inspector && <aside className="desktopInspector" id="workspace-inspector">
      <ResizeHandle label="Resize details" controls="workspace-inspector" edge="left"
        width={inspectorWidth} {...inspectorLimits} onResize={width => setView(value => ({ ...value, inspectorWidth: width }))} />
      <div className="desktopInspectorHeading">
        <h3>Details</h3>
        <button type="button" aria-label="Close details" onClick={() => setInspector(false)}>×</button>
      </div>
      {detail && <section className="desktopTabDetail" id="selected-tab-details" tabIndex={-1} aria-labelledby="selected-tab-title">
        <div className="desktopTabOverview">
          <TabIcon url={detail.tab.url} label={detail.tab.title} size={48} />
          <h3 id="selected-tab-title">{detail.tab.title}</h3>
          <p className="muted">{detail.tab.url}</p>
        </div>
        <dl><dt className="muted">Workspace</dt><dd>{w.name}</dd></dl>
        <div className="desktopInspectorActions">
        {safeUrl(detail.tab.url) && <a href={detail.tab.url} target="_blank" rel="noreferrer">Open tab ↗</a>}
        <button disabled={busy} onClick={() => copyUrl(detail.tab.url)}>Copy URL</button>
        {items.length > 1 && <select aria-label="Move selected tab to workspace" value="" disabled={busy}
          onChange={event => moveTab(detail, event.currentTarget.value)}>
          <option value="" disabled>Move to workspace…</option>
          {items.filter(item => item.id !== w.id).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
        <button className="destructive" disabled={busy} onClick={() => removeTab(detail)}>Remove</button>
        </div>
      </section>}
      <div className="desktopResumeDetails">
        {summaries.get(w.id) && <p className="muted">{summaries.get(w.id)}</p>}
        <WorkspaceContext workspace={w} busy={busy} onSave={(expected, next) => saveContext(w, expected, next)} />
      </div>
      <WorkspaceAppearanceControls workspace={w} busy={busy} onChange={appearance => void run(async () => {
        await commit(items.map(item => item === w ? { ...item, appearance } : item));
        setMessage('Workspace appearance saved.');
      })} />
    </aside> : <WorkspaceContext workspace={w} busy={busy} onSave={(expected, next) => saveContext(w, expected, next)} />}
    <div className="actions">{!fullPage && <button className="primary" disabled={busy || !w.tabs.length} onClick={() => resumeWorkspace(w)}>Resume ↗</button>}
      {fullPage && <button disabled={busy || !tabs.length} onClick={() => saveWindowTo(w)}>Save window tabs</button>}
      {fullPage && <select aria-label="Sort saved tabs" value={tabOrder}
        onChange={event => {
          const order = event.currentTarget.value as TabOrder;
          setView(value => ({ ...value, tabOrder: order }));
        }}>
        <option value="saved">Sort · Saved order</option>
        <option value="title">Sort · Title</option>
        <option value="domain">Sort · Domain</option>
      </select>}
      <button disabled={busy} onClick={() => startRename(w)}>Rename</button>
      <button disabled={busy} onClick={() => void deleteWorkspace(w)}>Delete</button>
    </div>
    {fullPage && editing === w.id && nameForm}
    {fullPage && !w.tabs.length && <p className="desktopEmpty muted">No saved tabs. Add tabs from Current window.</p>}
    {(fullPage||expanded.includes(w.id)||searching)&&<ul className={fullPage && gridView ? 'desktopTabGrid' : undefined}>{rows.map(({ tab, index }) => {
      const location = { workspaceId: w.id, index, tab };
      return <SavedTabRow
        key={`${tab.url}-${index}`}
        tab={tab}
        fullPage={fullPage}
        inspected={fullPage && inspector && detail?.index === index}
        onInspect={fullPage ? () => inspectTab(location) : undefined}
        onContextMenu={fullPage ? event => setContextTarget({ position: contextPosition(event), workspaceId: w.id, tab: location }) : undefined}
        destinations={items.filter(workspace => workspace.id !== w.id)}
        busy={busy}
        onMove={destinationId => moveTab(location, destinationId)}
        onRemove={() => removeTab(location)}
        onDragStart={event => {
          event.dataTransfer.setData(savedTabDragType, '');
          event.dataTransfer.effectAllowed = 'move';
          draggedTab.current = location;
        }}
        onDragEnd={endDrag}
      />;
    })}</ul>}</article>;
  })}</div></section>
  </div>
  {contextTarget && contextWorkspace && (!menuTab || contextWorkspace.tabs[menuTab.index] === menuTab.tab) &&
    <ContextActions position={contextTarget.position} label={menuTab?.tab.title ?? contextWorkspace.name} onDismiss={() => setContextTarget(null)}
      actions={menuTab ? [
        { label: 'Open tab', disabled: !safeUrl(menuTab.tab.url), run: () => { window.open(menuTab.tab.url, '_blank', 'noopener,noreferrer'); } },
        { label: 'Copy URL', disabled: busy, run: () => copyUrl(menuTab.tab.url) },
        { label: 'Show details', run: () => inspectTab(menuTab) },
        { label: 'Remove saved tab', destructive: true, disabled: busy, run: () => removeTab(menuTab) },
      ] : [
        { label: 'Restore workspace', disabled: busy || !contextWorkspace.tabs.length, run: () => resumeWorkspace(contextWorkspace) },
        { label: 'Rename workspace', disabled: busy, run: () => {
          navigate({ kind: 'workspace', id: contextWorkspace.id });
          startRename(contextWorkspace);
        } },
        { label: 'Delete workspace', destructive: true, disabled: busy, run: () => { void deleteWorkspace(contextWorkspace); } },
      ]} />}
  {fullPage ? <div className="desktopNotice" data-open={!!message}>
    <p role="status">{message}</p>
    {message && <button type="button" aria-label="Dismiss notification" onClick={() => setMessage('')}>×</button>}
  </div> : <p role="status" className="muted">{message}</p>}
  <footer>Saved on this device. Resuming never closes your existing tabs.</footer></main>
}
