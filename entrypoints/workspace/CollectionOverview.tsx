import { useRef, useState } from 'react';
import type { LiveTab, Workspace } from '../../services/workspaces';
import ActionMenu from './ActionMenu';
import TabIcon from './TabIcon';
import { WorkspaceMarker } from './WorkspaceAppearance';

const openTabDrag = 'application/x-tabloom-open-tab';

export default function CollectionOverview({ items, ready, tabs, busy, onOpen, onCreate, onSaveTab }: {
  items: Workspace[];
  ready: boolean;
  tabs: LiveTab[];
  busy: boolean;
  onOpen: (workspace: Workspace, tabIndex?: number) => void;
  onCreate: () => void;
  onSaveTab: (tab: LiveTab, workspace: Workspace) => void;
}) {
  const [showTabs, setShowTabs] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const dragging = useRef<LiveTab | null>(null);
  function endDrag() {
    dragging.current = null;
    setTarget(null);
  }

  return <section className="desktopUtility collectionOverview">
    <div className="workspaceToolbar heading">
      <h2>Workspaces</h2>
      <div className="desktopViewControls">
        <button type="button" aria-pressed={showTabs} onClick={() => setShowTabs(value => !value)}>Quick save</button>
        <button className="primary" type="button" disabled={!ready || busy} onClick={onCreate}>+ New workspace</button>
      </div>
    </div>
    {!ready && <p role="status">Loading workspaces…</p>}
    {ready && items.length === 0 && <p className="muted">Save your current window to create a workspace.</p>}
    <div className="collectionLayout" data-dock={showTabs}>
    <div className="collectionGrid">{items.map(workspace => <section key={workspace.id} className="collectionCard"
      data-drop={target === workspace.id}
      onDragOver={event => {
        if (busy || !dragging.current || !event.dataTransfer.types.includes(openTabDrag)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setTarget(workspace.id);
      }}
      onDragLeave={event => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setTarget(current => current === workspace.id ? null : current);
      }}
      onDrop={event => {
        const tab = dragging.current;
        if (busy || !tab || !event.dataTransfer.types.includes(openTabDrag)) return;
        event.preventDefault();
        endDrag();
        onSaveTab(tab, workspace);
      }}>
      <h3><button type="button" className="collectionTitle" onClick={() => onOpen(workspace)}>
        <WorkspaceMarker workspace={workspace} /><span>{workspace.name}</span>
        <small>{workspace.tabs.length} {workspace.tabs.length === 1 ? 'tab' : 'tabs'}</small>
      </button></h3>
      {workspace.tabs.length > 0 ? <ul>{workspace.tabs.slice(0, 4).map((tab, index) => <li key={index}>
        <button type="button" onClick={() => onOpen(workspace, index)}>
          <TabIcon url={tab.url} label={tab.title} /><span>{tab.title}</span>
        </button>
      </li>)}</ul> : <p className="muted collectionEmpty">No saved tabs</p>}
      {workspace.tabs.length > 4 && <button type="button" className="collectionMore" onClick={() => onOpen(workspace)}>
        View all {workspace.tabs.length} tabs
      </button>}
    </section>)}</div>
    {showTabs && <aside className="collectionOpenTabs" aria-label="Open tabs in this window">
      <h3>Open tabs <small>{tabs.length}</small></h3>
      <p className="muted">{tabs.length ? 'Drag a tab into a workspace, or use its Save menu.' : 'No web tabs in this window.'}</p>
      <ul>{tabs.map(tab => <li key={tab.id} draggable={!busy && items.length > 0}
        onDragStart={event => {
          dragging.current = tab;
          event.dataTransfer.setData(openTabDrag, '');
          event.dataTransfer.effectAllowed = 'copy';
        }} onDragEnd={endDrag}>
        <TabIcon url={tab.url} label={tab.title} /><span title={tab.title}>{tab.title}</span>
        {items.length > 0 && <ActionMenu label={`Save ${tab.title} to workspace`} disabled={busy}
          actions={items.map(workspace => ({ label: workspace.name, run: () => onSaveTab(tab, workspace) }))}>＋</ActionMenu>}
      </li>)}</ul>
    </aside>}
    </div>
  </section>;
}
