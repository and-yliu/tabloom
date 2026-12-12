import { safeUrl, type Workspace } from '../../services/workspaces';
import TabIcon from './TabIcon';
import { WorkspaceMarker } from './WorkspaceAppearance';

export default function LibraryView({ kind, workspaces, ready, onShowWorkspace }: {
  kind: 'all' | 'recent';
  workspaces: Workspace[];
  ready: boolean;
  onShowWorkspace: (workspace: Workspace, index?: number) => void;
}) {
  const allTabs = kind === 'all';
  const groups = allTabs ? workspaces.filter(workspace => workspace.tabs.length) :
    [...workspaces].sort((a, b) => b.updatedAt - a.updatedAt || a.name.localeCompare(b.name));

  return <section className="desktopUtility desktopLibrary">
    <div className="workspaceToolbar heading"><h2>{allTabs ? 'All tabs' : 'Recent workspaces'}</h2></div>
    {!groups.length && <p className="muted" role="status">
      {!ready ? 'Loading…' : allTabs ? 'No saved tabs yet.' : 'No workspaces yet.'}
    </p>}
    {allTabs ? groups.map(workspace => <section key={workspace.id}>
      <h3><button onClick={() => onShowWorkspace(workspace)}><WorkspaceMarker workspace={workspace} /> {workspace.name}</button></h3>
      <ul>{workspace.tabs.map((tab, index) => <li key={index} className="libraryRow">
        <TabIcon url={tab.url} label={tab.title} />
        <div>
          <button onClick={() => onShowWorkspace(workspace, index)}>{tab.title}</button>
          <small title={tab.url}>{tab.url}</small>
        </div>
        {safeUrl(tab.url) && <a href={tab.url} target="_blank" rel="noreferrer" aria-label={`Open ${tab.title} in a new tab`}>↗</a>}
      </li>)}</ul>
    </section>) : <ul>{groups.map(workspace => <li key={workspace.id} className="libraryRow">
      <WorkspaceMarker workspace={workspace} />
      <div>
        <button onClick={() => onShowWorkspace(workspace)}>{workspace.name}</button>
        <small>{workspace.tabs.length} {workspace.tabs.length === 1 ? 'tab' : 'tabs'} · Updated {new Date(workspace.updatedAt).toLocaleDateString()}</small>
      </div>
    </li>)}</ul>}
  </section>;
}
