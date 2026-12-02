import type { DragEvent } from 'react';
import type { SavedTab, Workspace } from '../../services/workspaces';

type Props = {
  tab: SavedTab;
  destinations: Workspace[];
  busy: boolean;
  onMove: (destinationId: string) => void;
  onDragStart: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
};

export default function SavedTabRow({ tab, destinations, busy, onMove, onDragStart, onDragEnd }: Props) {
  const movable = destinations.length > 0 && !busy;

  return (
    <li className="savedTab" draggable={movable} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <a href={tab.url} target="_blank" rel="noreferrer" draggable={false}>{tab.title}</a>
      <small>{tab.url}</small>
      {destinations.length > 0 && (
        <select
          aria-label={`Move ${tab.title} to workspace`}
          value=""
          disabled={busy}
          onChange={event => onMove(event.currentTarget.value)}
        >
          <option value="" disabled>Move to workspace…</option>
          {destinations.map(workspace => (
            <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
          ))}
        </select>
      )}
    </li>
  );
}
