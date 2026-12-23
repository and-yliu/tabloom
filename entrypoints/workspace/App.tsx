import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import NavigationIcon from '../../components/NavigationIcon';
import TabIcon from '../../components/TabIcon';
import { WorkspaceMarker } from '../../components/WorkspaceMarker';
import { useBreakValue } from '../../components/useBreakValue';
import { useWorkspaces } from '../../components/useWorkspaces';
import { loadBreakMinutes, subscribeToBreakMinutes } from '../../services/break';
import { summarizeSession } from '../../services/organize';
import {
  checkedSelection, currentTabs, focusTab, safeUrl, withoutSavedTab, workspacePageFromHash, workspacePageHash,
  type ResumeContext, type SavedTab, type Workspace, type WorkspacePage,
} from '../../services/workspaces';
import ActionMenu from '../../components/ActionMenu';
import ContextActions, { contextPosition, type ContextPosition } from '../../components/ContextActions';
import RestoreMenu, { restoreActions } from '../../components/RestoreMenu';
import Blocklist from './Blocklist';
import CollectionOverview from './CollectionOverview';
import OpenTabs from './OpenTabs';
import RecentTabs from './RecentTabs';
import ResizeHandle from './ResizeHandle';
import SavedTabRow from './SavedTabRow';
import SearchPalette from './SearchPalette';
import type { LiveSelection } from './SelectionBar';
import Settings from './Settings';
import WorkspaceAppearanceControls from './WorkspaceAppearance';
import WorkspaceContext from './WorkspaceContext';
import { inspectorLimits, loadWorkspaceView, saveWorkspaceView, sidebarLimits, type TabOrder } from './preferences';

const savedTabDragType = 'application/x-tabloom-saved-tab';

type TabLocation = { workspaceId: string; index: number; tab: SavedTab };
type ContextTarget = { position: ContextPosition; workspaceId: string; tab?: TabLocation };

function tabDomain(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

type Destination = WorkspacePage | { kind: 'create'; request: string };

export default function App() {
  const {
    items, liveWindow, ready, busy, message, setMessage, run, commit, saveWindow, saveTabsToWorkspace, resumeWorkspace,
  } = useWorkspaces();
  const { tabs } = liveWindow;
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Pick<Workspace, 'id' | 'name'> | null>(null);
  const breakMinutes = useBreakValue(loadBreakMinutes, subscribeToBreakMinutes, setMessage);
  const draggedTab = useRef<TabLocation | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [destination, setDestination] = useState<Destination>(() => workspacePageFromHash(window.location.hash));
  const [inspector, setInspector] = useState(false);
  const [view, setView] = useState(loadWorkspaceView);
  const { gridView, sidebarWidth, inspectorWidth, tabOrder, theme } = view;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [inspectedTab, setInspectedTab] = useState<TabLocation | null>(null);
  const [contextTarget, setContextTarget] = useState<ContextTarget | null>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const desktopNav = useRef<HTMLElement>(null);
  const selectionIndicator = useRef<HTMLSpanElement>(null);

  useEffect(() => saveWorkspaceView(view), [view]);

  useEffect(() => {
    function search(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      const inEditor = event.target instanceof HTMLElement &&
        (event.target.isContentEditable || !!event.target.closest('input, select, textarea'));
      const modified = event.metaKey || event.ctrlKey || event.altKey;
      const commandK = !event.altKey && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const slash = !inEditor && !modified && event.key === '/' && !searchDialog.current?.open;
      if (!commandK && !slash) return;
      event.preventDefault();
      if (!searchDialog.current?.open) searchDialog.current?.showModal();
    }
    window.addEventListener('keydown', search);
    return () => window.removeEventListener('keydown', search);
  }, []);

  function saveSelection(selection: LiveSelection, allWindows = false) {
    return run(async () => {
      const matched = checkedSelection(await currentTabs(allWindows), selection.tabs, selection.groupId);
      await saveTabsToWorkspace(matched, selection.name, selection.destinationId, selection.skipDuplicates);
    });
  }

  function acceptSuggestion(tab: SavedTab, destination: Workspace) {
    void run(() => saveTabsToWorkspace([tab], destination.name, destination.id, true));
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
      setMessage(`Moved to ${destination.name}.`);
    });
  }

  function endDrag() {
    draggedTab.current = null;
    setDropTarget(null);
  }

  function canDrop(event: DragEvent<HTMLElement>, workspaceId: string) {
    return !busy && draggedTab.current &&
      draggedTab.current.workspaceId !== workspaceId &&
      event.dataTransfer.types.includes(savedTabDragType);
  }

  const selected = destination.kind === 'workspace' ? items.find(item => item.id === destination.id) : undefined;
  const summary = useMemo(() => inspector && selected ? summarizeSession(selected.tabs) : '', [inspector, selected]);
  const showCollections = destination.kind === 'collections' || (destination.kind === 'workspace' && !selected);
  const showWindow = destination.kind === 'window' || destination.kind === 'create';

  useLayoutEffect(() => {
    const indicator = selectionIndicator.current;
    const nav = desktopNav.current;
    const active = nav?.querySelector<HTMLElement>('button[aria-current="page"]');
    if (!indicator || !nav || !active) return;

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

  const navigate = useCallback((next: Destination) => {
    setDestination(next);
    setContextTarget(null);
    setInspectedTab(null);
    setEditing(null);
    setName('');
  }, []);

  useEffect(() => {
    const onHashChange = () => navigate(workspacePageFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navigate]);

  useEffect(() => {
    if (destination.kind === 'workspace' && !ready) return;
    if (destination.kind === 'workspace' && !selected) {
      navigate({ kind: 'collections' });
      return;
    }
    const hash = workspacePageHash(destination.kind === 'create' ? { kind: 'window' } : destination);
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + hash);
    }
  }, [destination, navigate, ready, selected]);

  function startRename(workspace: Workspace) {
    if (workspace !== selected) showWorkspace(workspace);
    setEditing({ id: workspace.id, name: workspace.name });
    setName(workspace.name);
    requestAnimationFrame(() => nameInput.current?.select());
  }

  function startNewWorkspace() {
    navigate({ kind: 'create', request: crypto.randomUUID() });
  }

  function inspectTab(location: TabLocation) {
    setInspectedTab(location);
    setInspector(true);
    if (window.matchMedia('(max-width: 959px)').matches) {
      requestAnimationFrame(() => document.getElementById('selected-tab-details')?.focus());
    }
  }

  function showWorkspace(workspace: Workspace, index?: number) {
    navigate({ kind: 'workspace', id: workspace.id });
    if (index !== undefined) inspectTab({ workspaceId: workspace.id, index, tab: workspace.tabs[index] });
  }

  function copyUrl(url: string) {
    void run(async () => {
      await navigator.clipboard.writeText(url);
      setMessage('Copied URL.');
    });
  }

  const contextWorkspace = items.find(item => item.id === contextTarget?.workspaceId);
  const menuTab = contextTarget?.tab;
  const commands = [
    { label: 'Create workspace', icon: '+', run: startNewWorkspace, disabled: !ready || busy },
    {
      label: selected ? `Save window tabs to ${selected.name}` : 'Save window tabs as a workspace',
      icon: '↳',
      run: selected ? () => void saveWindow(selected.name, selected.id) : startNewWorkspace,
      disabled: !ready || busy || !tabs.length,
    },
    { label: 'Manage open tabs', icon: '▣', run: () => navigate({ kind: 'window' }) },
    { label: 'Browse workspaces', icon: '▦', run: () => navigate({ kind: 'collections' }) },
    { label: 'Open Recent tab history', icon: '◷', run: () => navigate({ kind: 'recent' }) },
    { label: 'Manage blocked websites', icon: '⊘', run: () => navigate({ kind: 'blocked' }) },
    { label: 'Open Settings', icon: '⚙', run: () => navigate({ kind: 'settings' }) },
  ];

  const nameForm = <form className="workspaceNameForm" onSubmit={event => {
    event.preventDefault();
    const title = name.trim();
    if (!ready || busy || !title) return;
    void run(async () => {
      if (editing) {
        if (items.find(item => item.id === editing.id)?.name !== editing.name) {
          throw new Error('This workspace was renamed in another view. Cancel and reopen Rename to review it.');
        }
        await commit(items.map(item => item.id === editing.id ? { ...item, name: title, updatedAt: Date.now() } : item));
        setEditing(null);
      } else {
        // This form creates an empty workspace. Saving live tabs uses the selection bar.
        const workspace = { id: crypto.randomUUID(), name: title, tabs: [], updatedAt: Date.now() };
        await commit([workspace, ...items]);
        setDestination({ kind: 'workspace', id: workspace.id });
      }
      setName('');
      setMessage('Workspace saved.');
    });
  }}><input ref={nameInput} aria-label="Workspace name" placeholder="Workspace name" value={name} onChange={event => setName(event.target.value)} />
    <button className="primary" disabled={!ready || busy || !name.trim()}>{editing ? 'Rename' : 'Save tabs'}</button>
    {editing && <button type="button" onClick={() => { setEditing(null); setName(''); }}>Cancel</button>}
  </form>;

  const rows = selected?.tabs.map((tab, index) => ({ tab, index })) ?? [];
  if (tabOrder !== 'saved') {
    rows.sort((a, b) => (tabOrder === 'domain' ? tabDomain(a.tab.url).localeCompare(tabDomain(b.tab.url)) : 0)
      || a.tab.title.localeCompare(b.tab.title) || a.index - b.index);
  }
  const detail = selected && inspectedTab?.workspaceId === selected.id && selected.tabs[inspectedTab.index] === inspectedTab.tab
    ? inspectedTab : selected && rows[0] ? { workspaceId: selected.id, ...rows[0] } : null;
  const destinations = items.filter(item => item !== selected);

  return <main className={`fullWorkspacePage${sidebarOpen ? '' : ' sidebarCollapsed'}`}
    data-theme={theme}
    style={{ '--sidebar-width': `${sidebarWidth}px`, '--inspector-width': `${inspectorWidth}px` } as CSSProperties}>
    <header>
      <div className="brand"><span className="logo" aria-hidden="true">✳</span><div><h1>Tabloom</h1></div></div>
      <button className="sidebarToggle" aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'} aria-expanded={sidebarOpen} aria-controls="workspace-navigation"
        title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'} onClick={() => setSidebarOpen(value => !value)}><NavigationIcon name="sidebar" /></button>
    </header>
    <button className="desktopSearch" aria-label="Search Tabloom" title="Search Tabloom (/ or ⌘K)" onClick={() => searchDialog.current?.showModal()}>
      <NavigationIcon name="search" /><span>Search</span><kbd>/</kbd>
    </button>
    <nav ref={desktopNav} className="desktopNav" id="workspace-navigation" aria-label="Tabloom">
      <span ref={selectionIndicator} className="desktopNavIndicator" aria-hidden="true" />
      <button aria-label="Overview" title="Overview" aria-current={showCollections ? 'page' : undefined} onClick={() => navigate({ kind: 'collections' })}><NavigationIcon name="overview" /><span className="navLabel">Overview</span></button>
      <button aria-label="Open tabs" title="Open tabs" aria-current={showWindow ? 'page' : undefined} onClick={() => navigate({ kind: 'window' })}><NavigationIcon name="window" /><span className="navLabel">Open tabs</span></button>
      <button aria-label="Recent" title="Recent" aria-current={destination.kind === 'recent' ? 'page' : undefined} onClick={() => navigate({ kind: 'recent' })}><NavigationIcon name="recent" /><span className="navLabel">Recent</span></button>
      <button aria-label="Blocked websites" title="Blocked websites" aria-current={destination.kind === 'blocked' ? 'page' : undefined} onClick={() => navigate({ kind: 'blocked' })}><NavigationIcon name="blocked" /><span className="navLabel">Blocked websites</span></button>
      <div className="navHeading"><span className="navLabel">Workspaces</span><button aria-label="New workspace" title="New workspace" onClick={startNewWorkspace}><NavigationIcon name="add" /></button></div>
      {items.map(item => <button key={item.id} aria-current={selected === item ? 'page' : undefined}
        aria-label={item.name} title={item.name}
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
        <WorkspaceMarker workspace={item} railLabel /><span className="navLabel">{item.name}</span><small>{item.tabs.length}</small>
      </button>)}
      <button className="desktopSettingsLink" aria-label="Settings" title="Settings" aria-current={destination.kind === 'settings' ? 'page' : undefined}
        onClick={() => navigate({ kind: 'settings' })}><NavigationIcon name="settings" /><span className="navLabel">Settings</span></button>
    </nav>
    {sidebarOpen && <ResizeHandle label="Resize sidebar" controls="workspace-navigation" edge="right"
      width={sidebarWidth} {...sidebarLimits} onResize={width => setView(value => ({ ...value, sidebarWidth: width }))} />}
    <SearchPalette dialog={searchDialog} workspaces={items} tabs={tabs} commands={commands} query={query} ready={ready}
      onQuery={setQuery} onWorkspace={showWorkspace} onTab={tab => void run(() => focusTab(tab))} />
    <div className="workspaceLayout">
      {showCollections && <CollectionOverview items={items} ready={ready} tabs={tabs} busy={busy}
        onOpen={showWorkspace} onCreate={startNewWorkspace}
        order={view.workspaceOrder} onOrderChange={workspaceOrder => setView(value => ({ ...value, workspaceOrder }))}
        onRestore={resumeWorkspace} onRename={startRename} onDelete={deleteWorkspace}
        onSaveTab={(tab, workspace) => void run(async () => {
          const latest = (await currentTabs()).find(candidate => candidate.id === tab.id && candidate.url === tab.url);
          if (!latest) throw new Error('That tab changed. Choose it again from Open tabs.');
          await saveTabsToWorkspace([latest], workspace.name, workspace.id, true);
        })} />}
      {destination.kind === 'recent' && <RecentTabs />}
      {showWindow && <OpenTabs key={destination.kind === 'create' ? destination.request : 'window'} current={liveWindow} workspaces={items}
        create={destination.kind === 'create'} emptyForm={nameForm} disabled={!ready || busy}
        onSave={saveSelection} onSaveGroup={(tabs, name, id) => run(() => saveTabsToWorkspace(tabs, name, id, true))}
        onAccept={acceptSuggestion} onMessage={setMessage} run={run} />}
      {destination.kind === 'settings' && <Settings theme={theme} minutes={breakMinutes}
        onThemeChange={theme => setView(value => ({ ...value, theme }))} onError={setMessage} />}
      {destination.kind === 'blocked' && <section className="desktopUtility">
        <div className="workspaceToolbar heading"><h2>Blocked websites</h2></div>
        <Blocklist />
      </section>}
      {selected && <section className="savedWorkspaces" key={selected.id}>
        <div className="heading workspaceToolbar"><h2>{selected.name}</h2>
          <div className="desktopViewControls">
            <div className="viewMode" role="group" aria-label="Saved tabs layout">
              <button aria-pressed={!gridView} onClick={() => setView(value => ({ ...value, gridView: false }))}>List</button>
              <button aria-pressed={gridView} onClick={() => setView(value => ({ ...value, gridView: true }))}>Grid</button>
            </div>
            <button aria-pressed={inspector} onClick={() => setInspector(value => !value)}>Details</button>
          </div>
        </div>
        <div className="workspaceCards">
          <article>
            <div className="desktopWorkspaceHeader">
              <div>
                <h3>{selected.name}</h3>
                <p className="muted">{selected.tabs.length} {selected.tabs.length === 1 ? 'tab' : 'tabs'} · Updated {new Date(selected.updatedAt).toLocaleDateString()}</p>
              </div>
              <RestoreMenu className="primary" workspace={selected} busy={busy} onRestore={resumeWorkspace} />
            </div>
            <div className="heading"><h3>Saved tabs</h3><span className="muted">{selected.tabs.length} {selected.tabs.length === 1 ? 'item' : 'items'}</span></div>
            {inspector && <aside className="desktopInspector" id="workspace-inspector">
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
                <dl><dt className="muted">Workspace</dt><dd>{selected.name}</dd></dl>
                <div className="desktopInspectorActions">
                  {safeUrl(detail.tab.url) && <a href={detail.tab.url} target="_blank" rel="noreferrer">Open tab ↗</a>}
                  <button disabled={busy} onClick={() => copyUrl(detail.tab.url)}>Copy URL</button>
                  {items.length > 1 && <ActionMenu label="Move selected tab to workspace" disabled={busy}
                    actions={destinations.map(item => ({ label: item.name, run: () => moveTab(detail, item.id) }))}>
                    Move to workspace…
                  </ActionMenu>}
                  <button className="destructive" disabled={busy} onClick={() => removeTab(detail)}>Remove</button>
                </div>
              </section>}
              <div className="desktopResumeDetails">
                {summary && <p className="muted">{summary}</p>}
                <WorkspaceContext workspace={selected} busy={busy} onSave={(expected, next) => saveContext(selected, expected, next)} />
              </div>
              <WorkspaceAppearanceControls workspace={selected} busy={busy} onChange={appearance => void run(async () => {
                await commit(items.map(item => item === selected ? { ...item, appearance } : item));
                setMessage('Workspace appearance saved.');
              })} />
            </aside>}
            <div className="actions">
              <button disabled={busy || !tabs.length} onClick={() => void saveWindow(selected.name, selected.id)}>Save window tabs</button>
              <ActionMenu label="Sort saved tabs" actions={([
                ['saved', 'Saved order'], ['title', 'Title'], ['domain', 'Domain'],
              ] satisfies [TabOrder, string][]).map(([order, label]) => ({
                label, checked: tabOrder === order, run: () => setView(value => ({ ...value, tabOrder: order })),
              }))}>Sort ▾</ActionMenu>
              <ActionMenu label="Workspace actions" disabled={busy} actions={[
                { label: 'Rename workspace', run: () => startRename(selected) },
                { label: 'Delete workspace', destructive: true, run: () => { void deleteWorkspace(selected); } },
              ]}>⋯</ActionMenu>
            </div>
            {editing?.id === selected.id && nameForm}
            {!selected.tabs.length && <p className="desktopEmpty muted">No saved tabs. Add tabs from Open tabs.</p>}
            <ul className={gridView ? 'desktopTabGrid' : undefined}>{rows.map(({ tab, index }) => {
              const location = { workspaceId: selected.id, index, tab };
              return <SavedTabRow
                key={`${tab.url}-${index}`}
                tab={tab}
                inspected={inspector && detail?.index === index}
                onInspect={() => inspectTab(location)}
                onContextMenu={event => setContextTarget({ position: contextPosition(event), workspaceId: selected.id, tab: location })}
                destinations={destinations}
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
            })}</ul>
          </article>
        </div>
      </section>}
    </div>
    {contextTarget && contextWorkspace && (!menuTab || contextWorkspace.tabs[menuTab.index] === menuTab.tab) &&
      <ContextActions position={contextTarget.position} label={menuTab?.tab.title ?? contextWorkspace.name} onDismiss={() => setContextTarget(null)}
        actions={menuTab ? [
          { label: 'Open tab', disabled: !safeUrl(menuTab.tab.url), run: () => { window.open(menuTab.tab.url, '_blank', 'noopener,noreferrer'); } },
          { label: 'Copy URL', disabled: busy, run: () => copyUrl(menuTab.tab.url) },
          { label: 'Show details', run: () => inspectTab(menuTab) },
          { label: 'Remove saved tab', destructive: true, disabled: busy, run: () => removeTab(menuTab) },
        ] : [
          ...restoreActions(contextWorkspace, busy, resumeWorkspace),
          { label: 'Rename workspace', disabled: busy, run: () => startRename(contextWorkspace) },
          { label: 'Delete workspace', destructive: true, disabled: busy, run: () => { void deleteWorkspace(contextWorkspace); } },
        ]} />}
    <div className="desktopNotice" data-open={!!message}>
      <p role="status">{message}</p>
      {message && <button type="button" aria-label="Dismiss notification" onClick={() => setMessage('')}>×</button>}
    </div>
    <footer>Saved on this device</footer>
  </main>
}
