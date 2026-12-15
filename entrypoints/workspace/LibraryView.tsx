import { safeUrl, type Workspace } from '../../services/workspaces';
import TabIcon from './TabIcon';
import { WorkspaceMarker } from './WorkspaceAppearance';

export default function LibraryView({ workspaces, ready, onShowWorkspace }: {
  workspaces: Workspace[];
  ready: boolean;
  onShowWorkspace: (workspace: Workspace, index?: number) => void;
}) {
  const groups = workspaces.filter(workspace => workspace.tabs.length);

  return <section className="desktopUtility desktopLibrary">
    <div className="workspaceToolbar heading"><h2>All tabs</h2></div>
    {!groups.length && <p className="muted" role="status">
      {!ready ? 'Loading…' : 'No saved tabs yet.'}
    </p>}
    {groups.map(workspace => <section key={workspace.id}>
      <h3><button onClick={() => onShowWorkspace(workspace)}><WorkspaceMarker workspace={workspace} /> {workspace.name}</button></h3>
      <ul>{workspace.tabs.map((tab, index) => <li key={index} className="libraryRow">
        <TabIcon url={tab.url} label={tab.title} />
        <div>
          <button onClick={() => onShowWorkspace(workspace, index)}>{tab.title}</button>
          <small title={tab.url}>{tab.url}</small>
        </div>
        {safeUrl(tab.url) && <a href={tab.url} target="_blank" rel="noreferrer" aria-label={`Open ${tab.title} in a new tab`}>↗</a>}
      </li>)}</ul>
    </section>)}
  </section>;
}
