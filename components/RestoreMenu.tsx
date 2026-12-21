import type { RestoreTarget, Workspace } from '../services/workspaces';
import ActionMenu from './ActionMenu';

export type RestoreWorkspace = (workspace: Workspace, target: RestoreTarget) => void;

export function restoreActions(workspace: Workspace, busy: boolean, onRestore: RestoreWorkspace) {
  const disabled = busy || !workspace.tabs.length;
  return [
    { label: 'Open as a group in this window', disabled, run: () => onRestore(workspace, 'group') },
    { label: 'Open in a new window', disabled, run: () => onRestore(workspace, 'window') },
  ];
}

export default function RestoreMenu({ workspace, busy, onRestore, label = 'Restore', className }: {
  workspace: Workspace;
  busy: boolean;
  onRestore: RestoreWorkspace;
  label?: 'Resume' | 'Restore';
  className?: string;
}) {
  return <ActionMenu className={className} label={`${label} ${workspace.name}`} disabled={busy || !workspace.tabs.length}
    actions={restoreActions(workspace, busy, onRestore)}>{label} ▾</ActionMenu>;
}
