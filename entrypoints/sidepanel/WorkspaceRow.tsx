import { useState } from 'react';
import { safeUrl, type SavedTab, type Workspace } from '../../services/workspaces';
import NavigationIcon from '../../components/NavigationIcon';
import RestoreMenu, { type RestoreWorkspace } from '../../components/RestoreMenu';
import TabIcon from '../../components/TabIcon';
import { WorkspaceMarker } from '../../components/WorkspaceMarker';

type Props = {
  workspace: Workspace;
  tabs: SavedTab[];
  initiallyOpen: boolean;
  busy: boolean;
  onRestore: RestoreWorkspace;
  onManage: () => void;
};

export default function WorkspaceRow({ workspace, tabs, initiallyOpen, busy, onRestore, onManage }: Props) {
  const [open, setOpen] = useState(initiallyOpen);
  const count = workspace.tabs.length;
  const start = workspace.startingUrl && workspace.tabs.find(tab => tab.url === workspace.startingUrl);

  return <article>
    <div className="workspaceHeading">
      <button className="toggle" aria-expanded={open} aria-label={workspace.name} title={workspace.name}
        onClick={() => setOpen(!open)}>
        <WorkspaceMarker workspace={workspace} />
        <span className="identity">
          <strong>{workspace.name}</strong>
          <small>{count} {count === 1 ? 'tab' : 'tabs'}</small>
        </span>
        <NavigationIcon name="chevron" />
      </button>
      <RestoreMenu className="resume" label="Resume" workspace={workspace} busy={busy} onRestore={onRestore} />
    </div>
    {open && <div className="preview">
      <button className="pageLink" disabled={busy} onClick={onManage}>
        Manage workspace <NavigationIcon name="external" />
      </button>
      {workspace.note && <p>{workspace.note}</p>}
      <ul>{tabs.filter(tab => safeUrl(tab.url)).map((tab, index) =>
        <li key={index}>
          <a href={tab.url} target="_blank" rel="noreferrer" title={tab.url}>
            <TabIcon url={tab.url} label={tab.title} />
            <span>{tab.title}</span>
            {tab === start && <small>Start</small>}
          </a>
        </li>)}</ul>
    </div>}
  </article>;
}
