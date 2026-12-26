import { useMemo, useRef, useState } from 'react';
import type { LiveTab, Workspace } from '../../services/workspaces';
import ActionMenu from '../../components/ActionMenu';
import RestoreMenu, { type RestoreWorkspace } from '../../components/RestoreMenu';
import TabIcon from '../../components/TabIcon';
import { WorkspaceMarker } from '../../components/WorkspaceMarker';
import type { WorkspaceOrder } from './preferences';

const openTabDrag = 'application/x-tabloom-open-tab';

type Props = {
  items: Workspace[];
  order: WorkspaceOrder;
  onOrderChange: (order: WorkspaceOrder) => void;
  ready: boolean;
  tabs: LiveTab[];
  busy: boolean;
  onOpen: (workspace: Workspace, tabIndex?: number) => void;
  onCreate: () => void;
  onRestore: RestoreWorkspace;
  onRename: (workspace: Workspace) => void;
  onDelete: (workspace: Workspace) => void;
  onSaveTab: (tab: LiveTab, workspace: Workspace) => void;
};

export default function CollectionOverview({
  items, order, onOrderChange, ready, tabs, busy, onOpen, onCreate, onRestore, onRename, onDelete, onSaveTab,
}: Props) {
  const [showTabs, setShowTabs] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const dragging = useRef<LiveTab | null>(null);
  const sorted = useMemo(() => [...items].sort((a, b) => {
    if (order === 'name') return a.name.localeCompare(b.name);
    if (order === 'tabs' && a.tabs.length !== b.tabs.length) return b.tabs.length - a.tabs.length;
    return b.updatedAt - a.updatedAt;
  }), [items, order]);

  function endDrag() {
    dragging.current = null;
    setTarget(null);
  }

  return <section className="desktopUtility collectionOverview">
    <div className="workspaceToolbar heading">
      <h2>Workspaces</h2>
      <div className="desktopViewControls">
        {items.length > 1 && <ActionMenu label="Sort workspaces" actions={([
          ['updated', 'Recently updated'], ['name', 'Name'], ['tabs', 'Most tabs'],
        ] satisfies [WorkspaceOrder, string][]).map(([value, label]) => ({
          label, checked: order === value, run: () => onOrderChange(value),
        }))}>Sort ▾</ActionMenu>}
        <button type="button" aria-pressed={showTabs} onClick={() => setShowTabs(value => !value)}>Quick save</button>
        <button className="primary" type="button" aria-haspopup="dialog" disabled={!ready || busy} onClick={onCreate}>+ New workspace</button>
      </div>
    </div>
    {!ready && <p role="status">Loading workspaces…</p>}
    {ready && items.length === 0 && <p className="muted">Create a workspace to start organizing tabs. You can add pages now or later.</p>}
    <div className="collectionLayout" data-dock={showTabs}>
      <div className="collectionGrid">{sorted.map(workspace => <section key={workspace.id} className="collectionCard"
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
        <WorkspacePreview workspace={workspace}
          busy={busy} onOpen={onOpen} onRestore={onRestore} onRename={onRename} onDelete={onDelete} />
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
            actions={sorted.map(workspace => ({ label: workspace.name, run: () => onSaveTab(tab, workspace) }))}>＋</ActionMenu>}
        </li>)}</ul>
      </aside>}
    </div>
  </section>;
}

type PreviewProps = Pick<Props, 'busy' | 'onOpen' | 'onRestore' | 'onRename' | 'onDelete'> & {
  workspace: Workspace;
};

function WorkspacePreview({ workspace, busy, onOpen, onRestore, onRename, onDelete }: PreviewProps) {
  const start = workspace.tabs.find(tab => tab.url === workspace.startingUrl);
  const summary = workspace.note || (start && `Starts with ${start.title}`);
  return <>
    <div className="collectionHeading">
      <h3><button type="button" className="collectionTitle" title={workspace.name} onClick={() => onOpen(workspace)}>
        <WorkspaceMarker workspace={workspace} /><span>{workspace.name}</span>
        <small>{workspace.tabs.length} {workspace.tabs.length === 1 ? 'tab' : 'tabs'}</small>
      </button></h3>
      <ActionMenu label={`Actions for ${workspace.name}`} disabled={busy} actions={[
        { label: 'Rename workspace', run: () => onRename(workspace) },
        { label: 'Delete workspace', destructive: true, run: () => onDelete(workspace) },
      ]}>⋯</ActionMenu>
    </div>
    {summary && <p className="muted collectionSummary" title={summary}>{summary}</p>}
    {workspace.tabs.length > 0 ? <ul>{workspace.tabs.slice(0, 4).map((tab, index) => <li key={index}>
      <button type="button" title={tab.title} onClick={() => onOpen(workspace, index)}>
        <TabIcon url={tab.url} label={tab.title} /><span>{tab.title}</span>
      </button>
    </li>)}</ul> : <p className="muted collectionEmpty">No saved tabs</p>}
    {workspace.tabs.length > 4 && <button type="button" className="collectionMore" onClick={() => onOpen(workspace)}>
      View all {workspace.tabs.length} tabs
    </button>}
    <div className="collectionActions">
      <small>Updated {new Date(workspace.updatedAt).toLocaleDateString()}</small>
      <RestoreMenu workspace={workspace} busy={busy} onRestore={onRestore} />
    </div>
  </>;
}
