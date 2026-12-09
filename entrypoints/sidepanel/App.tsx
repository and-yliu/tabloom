import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { closeDuplicateTabs, currentTabs, focusTab, load, openWorkspacePage, planDuplicateClose, save, restore, subscribeToCurrentTabs, subscribeToWorkspaces, tabSnapshot, uniqueTabs, withoutSavedTab, type LiveWindow, type ResumeContext, type Workspace, type SavedTab } from '../../services/workspaces';
import { searchWorkspaces } from '../../services/workspaceSearch';
import WorkspaceContext from './WorkspaceContext';
import { summarizeSession } from '../../services/organize';
import LiveTabs, { type LiveSelection } from './LiveTabs';
import OrganizeReview from './OrganizeReview';
import WorkspaceSuggestions from './WorkspaceSuggestions';
import SavedTabRow from './SavedTabRow';
import Blocklist from './Blocklist';

const savedTabDragType = 'application/x-tabloom-saved-tab';

type TabLocation = { workspaceId: string; index: number; tab: SavedTab };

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
  return <main className={fullPage ? 'fullWorkspacePage' : undefined}>
  <header>
    <div className="brand"><span className="logo">✳</span><div><h1>Tabloom</h1><p>{fullPage ? 'Workspaces' : 'A little space for everything.'}</p></div></div>
    {fullPage ? <span className="local">● Local</span> :
      <button type="button" onClick={() => void run(async () => { await openWorkspacePage(); })}>Open full page ↗</button>}
  </header>
  <input className="search" type="search" aria-label="Search workspaces and tabs" placeholder="Search by project, page, or note…" value={query} onChange={e=>setQuery(e.target.value)}/>
  <div className="workspaceLayout">
  <div className="windowTools">
  <section><div className="heading currentWindowHeading"><h2>Current window</h2></div><p className="muted">{tabs.length} web tabs · Save them as a workspace.</p>
  <div className="actions">
    <button disabled={!ready || busy || !!reviewTabs} onClick={startReview}>Organize current window</button>
    <button disabled={busy} onClick={closeDuplicates}>Close duplicate tabs</button>
  </div>
  <Blocklist />
  <form onSubmit={e=>{e.preventDefault();if(!ready||busy||!name.trim())return;void run(async()=>{if(editing){await commit(items.map(w=>w.id===editing?{...w,name:name.trim(),updatedAt:Date.now()}:w));setEditing(null)}else{const latest=await currentTabs();await commit([{id:crypto.randomUUID(),name:name.trim(),tabs:latest.map(tabSnapshot),updatedAt:Date.now()},...items])}setName('');setMessage('Workspace saved.');})}}><input aria-label="Workspace name" placeholder="Workspace name" value={name} onChange={e=>setName(e.target.value)}/><button className="primary" disabled={!ready||busy||!name.trim()}>{editing?'Rename':'Save tabs'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setName('')}}>Cancel</button>}</form>
  <LiveTabs window={liveWindow} workspaces={items} disabled={!ready || busy}
    onFocus={tab => void run(() => focusTab(tab))} onSave={saveSelection} />
  {ready && <WorkspaceSuggestions tabs={tabs} workspaces={items} busy={busy} onAccept={acceptSuggestion} />}
  </section>
  {reviewTabs && <OrganizeReview tabs={reviewTabs} workspaces={items} busy={busy}
    onSave={(selected, name, destinationId) => run(() => saveTabsToWorkspace(selected, name, destinationId, true))} onCancel={() => setReviewTabs(null)} />}
  </div>
  <section className="savedWorkspaces"><div className="heading"><h2>Workspaces</h2><span className="muted">{items.length}</span></div>{!ready&&<p>Loading…</p>}{ready&&!items.length&&<div className="empty">Your workspaces will live here. Save your first session above.</div>}{ready && items.length > 0 && results.length === 0 && <p className="muted">No matching workspaces.</p>}
  <div className="workspaceCards">{results.map(({ workspace: w, tabs: matchedTabs }) => {
    const matched = new Set(matchedTabs);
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
    ><div className="heading"><button className="workspaceTitle" onClick={()=>setExpanded(v=>v.includes(w.id)?v.filter(id=>id!==w.id):[...v,w.id])} aria-expanded={expanded.includes(w.id)||searching}>{w.name}</button><span className="muted">{w.tabs.length} tabs</span></div>
    {summaries.get(w.id) && <p className="muted sessionSummary">{summaries.get(w.id)}</p>}
    <WorkspaceContext workspace={w} busy={busy} onSave={(expected, next) => saveContext(w, expected, next)} />
    <div className="actions"><button className="primary" disabled={busy||!w.tabs.length} onClick={()=>void run(async()=>{
      const result = await restore(w);
      setMessage(result === 'opened' ? 'Opened in a new window.' : 'Opened in a new window. The starting tab could not be focused.');
    })}>Resume ↗</button><button disabled={busy} onClick={()=>{setEditing(w.id);setName(w.name)}}>Rename</button><button disabled={busy} onClick={() => void deleteWorkspace(w)}>Delete</button></div>{(expanded.includes(w.id)||searching)&&<ul>{w.tabs.map((tab, index) => {
      if (!matched.has(tab)) return null;
      const location = { workspaceId: w.id, index, tab };
      return <SavedTabRow
        key={`${tab.url}-${index}`}
        tab={tab}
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
  </div><p role="status" className="muted">{message}</p><footer>Saved on this device. Resuming never closes your existing tabs.</footer></main>
}
