import { useEffect, useRef, useState, type DragEvent } from 'react';
import { currentTabs, load, save, restore, type Workspace, type SavedTab } from '../../services/workspaces';
import SavedTabRow from './SavedTabRow';

const savedTabDragType = 'application/x-tabloom-saved-tab';

type TabLocation = { workspaceId: string; index: number; tab: SavedTab };

export default function App() {
  const [items,setItems] = useState<Workspace[]>([]);
  const [tabs,setTabs] = useState<SavedTab[]>([]);
  const [name,setName] = useState(''); const [query,setQuery] = useState('');
  const [editing,setEditing] = useState<string|null>(null);
  const [message,setMessage] = useState(''); const [ready,setReady] = useState(false); const [busy,setBusy] = useState(false);
  const [expanded,setExpanded] = useState<string[]>([]);
  const running = useRef(false);
  const draggedTab = useRef<TabLocation | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  useEffect(() => { let active = true; load().then(v=>{if(active){setItems(v);setReady(true);}}).catch(e=>setMessage(String(e))); currentTabs().then(v=>{if(active)setTabs(v)}).catch(e=>setMessage(String(e))); return ()=>{active=false}; },[]);
  async function run(fn:()=>Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await fn();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function commit(next:Workspace[]) {await save(next);setItems(next)}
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
          return { ...workspace, updatedAt, tabs: source.tabs.filter((_, index) => index !== location.index) };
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

  const q=query.trim().toLowerCase();
  const matches=(t:SavedTab)=>`${t.title} ${t.url}`.toLowerCase().includes(q);
  return <main><header><div className="brand"><span className="logo">✳</span><div><h1>Tabloom</h1><p>A little space for everything.</p></div></div><span className="local">● Local</span></header>
  <input className="search" aria-label="Search workspaces and tabs" placeholder="Search your workspaces…" value={query} onChange={e=>setQuery(e.target.value)}/>
  <section><div className="heading"><h2>Current window</h2><button disabled={busy} onClick={()=>void run(async()=>setTabs(await currentTabs()))}>Refresh</button></div><p className="muted">{tabs.length} web tabs · Save them as a workspace.</p>
  <form onSubmit={e=>{e.preventDefault();if(!ready||busy||!name.trim())return;void run(async()=>{if(editing){await commit(items.map(w=>w.id===editing?{...w,name:name.trim(),updatedAt:Date.now()}:w));setEditing(null)}else{const latest=await currentTabs();setTabs(latest);await commit([{id:crypto.randomUUID(),name:name.trim(),tabs:latest,updatedAt:Date.now()},...items])}setName('');setMessage('Workspace saved.');})}}><input aria-label="Workspace name" placeholder="Workspace name" value={name} onChange={e=>setName(e.target.value)}/><button className="primary" disabled={!ready||busy||!name.trim()}>{editing?'Rename':'Save tabs'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setName('')}}>Cancel</button>}</form></section>
  <section><div className="heading"><h2>Workspaces</h2><span className="muted">{items.length}</span></div>{!ready&&<p>Loading…</p>}{ready&&!items.length&&<div className="empty">Your workspaces will live here. Save your first session above.</div>}{items.filter(w=>!q||w.name.toLowerCase().includes(q)||w.tabs.some(matches)).map(w=><article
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
    ><div className="heading"><button className="workspaceTitle" onClick={()=>setExpanded(v=>v.includes(w.id)?v.filter(id=>id!==w.id):[...v,w.id])} aria-expanded={expanded.includes(w.id)||!!q}>{w.name}</button><span className="muted">{w.tabs.length} tabs</span></div><div className="actions"><button className="primary" disabled={busy||!w.tabs.length} onClick={()=>void run(async()=>{await restore(w);setMessage('Opened in a new window.')})}>Resume ↗</button><button disabled={busy} onClick={()=>{setEditing(w.id);setName(w.name)}}>Rename</button><button disabled={busy} onClick={() => void deleteWorkspace(w)}>Delete</button></div>{(expanded.includes(w.id)||q)&&<ul>{w.tabs.map((tab, index) => {
      if (q && !w.name.toLowerCase().includes(q) && !matches(tab)) return null;
      const location = { workspaceId: w.id, index, tab };
      return <SavedTabRow
        key={`${tab.url}-${index}`}
        tab={tab}
        destinations={items.filter(workspace => workspace.id !== w.id)}
        busy={busy}
        onMove={destinationId => moveTab(location, destinationId)}
        onDragStart={event => {
          event.dataTransfer.setData(savedTabDragType, '');
          event.dataTransfer.effectAllowed = 'move';
          draggedTab.current = location;
        }}
        onDragEnd={endDrag}
      />;
    })}</ul>}</article>)}</section><p role="status" className="muted">{message}</p><footer>Saved on this device. Resuming never closes your existing tabs.</footer></main>
}
