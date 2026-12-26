import type { Workspace } from '../../services/workspaces';
import ActionMenu from '../../components/ActionMenu';
import NavigationIcon from '../../components/NavigationIcon';

type Props = {
  count: number;
  workspaces: Workspace[];
  disabled: boolean;
  onManage: () => void;
  onCreate: () => void;
  onAdd: (destinationId: string) => void;
};

export default function WindowSave({ count, workspaces, disabled, onManage, onCreate, onAdd }: Props) {
  const canSave = !disabled && count > 0;

  return <section className="window" aria-label="Current window">
    <div className="windowHeading">
      <div>
        <h2>{count} web {count === 1 ? 'tab' : 'tabs'}</h2>
        <button className="pageLink" disabled={disabled} onClick={onManage} title="Select, organize, and review open tabs in the full page">
          Manage tabs <NavigationIcon name="external" />
        </button>
      </div>
      <div className="windowSaveActions">
        <button type="button" className="primary" disabled={!canSave} aria-haspopup="dialog"
          title="Save this window in a new workspace" onClick={onCreate}>Save window</button>
        {workspaces.length > 0 && <ActionMenu label="Add to an existing workspace" disabled={!canSave}
          actions={workspaces.map(workspace => ({
            label: `Add tabs to ${workspace.name}`, disabled: !canSave, run: () => onAdd(workspace.id),
          }))}>Add to <NavigationIcon name="chevron" /></ActionMenu>}
      </div>
    </div>
  </section>;
}
