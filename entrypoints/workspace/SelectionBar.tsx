import { useState } from 'react';
import ActionMenu from '../../components/ActionMenu';
import type { LiveTab, Workspace } from '../../services/workspaces';

export type LiveSelection = {
  tabs: LiveTab[];
  groupId?: number;
  destinationId: string;
  name: string;
  skipDuplicates: boolean;
};

type Props = {
  tabs: LiveTab[];
  group?: { id: number; name: string };
  hiddenCount: number;
  workspaces: Workspace[];
  disabled: boolean;
  onClear: () => void;
  onSave: (selection: LiveSelection) => Promise<boolean>;
};

export function WorkspaceSaveActions({ workspaces, disabled, onSave }: {
  workspaces: Workspace[];
  disabled: boolean;
  onSave: (destinationId: string) => Promise<void>;
}) {
  return <div className="workspaceSaveActions">
    {workspaces.length > 0 && <ActionMenu label="Add to workspace" disabled={disabled} actions={workspaces.map(workspace => ({
      label: workspace.name, disabled, run: () => void onSave(workspace.id),
    }))}>Add to workspace ▾</ActionMenu>}
    <button type="button" className="primary" aria-haspopup="dialog" disabled={disabled}
      onClick={() => void onSave('')}>New workspace…</button>
  </div>;
}

export default function SelectionBar({ tabs, group, hiddenCount, workspaces, disabled, onClear, onSave }: Props) {
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  return <div className="selectionBar" role="group" aria-label="Selected tabs">
    <strong role="status">{tabs.length} selected{hiddenCount > 0 && ` · ${hiddenCount} hidden`}</strong>
    <button type="button" disabled={disabled} onClick={onClear}>Clear</button>
    <label><input type="checkbox" disabled={disabled} checked={skipDuplicates}
      onChange={e => setSkipDuplicates(e.currentTarget.checked)} /> Skip duplicate URLs</label>
    <WorkspaceSaveActions workspaces={workspaces} disabled={disabled} onSave={async destinationId => {
      if (await onSave({ tabs, groupId: group?.id, destinationId, name: group?.name ?? '', skipDuplicates })) onClear();
    }} />
  </div>;
}
