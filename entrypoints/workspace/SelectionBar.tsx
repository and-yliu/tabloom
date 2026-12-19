import { useState } from 'react';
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
  autoFocus: boolean;
  onClear: () => void;
  onSave: (selection: LiveSelection) => Promise<boolean>;
};

export default function SelectionBar({ tabs, group, hiddenCount, workspaces, disabled, autoFocus, onClear, onSave }: Props) {
  const [destinationId, setDestinationId] = useState('');
  const [name, setName] = useState(group?.name ?? '');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  return <form className="selectionBar" onSubmit={async event => {
    event.preventDefault();
    if (disabled || (!destinationId && !name.trim())) return;
    if (await onSave({ tabs, groupId: group?.id, destinationId, name: name.trim(), skipDuplicates })) onClear();
  }}>
    <strong role="status">{tabs.length} selected{hiddenCount > 0 && ` · ${hiddenCount} hidden`}</strong>
    <button type="button" onClick={onClear}>Clear</button>
    <label><input type="checkbox" checked={skipDuplicates} onChange={e => setSkipDuplicates(e.currentTarget.checked)} /> Skip duplicate URLs</label>
    <select aria-label="Save to workspace" value={destinationId} onChange={e => setDestinationId(e.currentTarget.value)}>
      <option value="">New workspace</option>
      {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
    </select>
    {!destinationId && <input aria-label="Workspace name" placeholder="Workspace name" autoFocus={autoFocus} value={name} onChange={e => setName(e.currentTarget.value)} />}
    <button className="primary" disabled={disabled || (!destinationId && !name.trim())}>Save selected</button>
  </form>;
}
