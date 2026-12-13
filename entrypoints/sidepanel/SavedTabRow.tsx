import type { DragEvent, MouseEvent } from 'react';
import type { SavedTab, Workspace } from '../../services/workspaces';
import TabIcon from '../workspace/TabIcon';
import ActionMenu from '../workspace/ActionMenu';

type Props = {
  tab: SavedTab;
  fullPage?: boolean;
  inspected?: boolean;
  onInspect?: () => void;
  onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
  destinations: Workspace[];
  busy: boolean;
  onMove: (destinationId: string) => void;
  onRemove: () => void;
  onDragStart: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
};

export default function SavedTabRow({ tab, fullPage, inspected, onInspect, onContextMenu, destinations, busy, onMove, onRemove, onDragStart, onDragEnd }: Props) {
  const movable = destinations.length > 0 && !busy;
  const hostname = (() => { try { return new URL(tab.url).hostname.replace(/^www\./, ''); } catch { return tab.url; } })();

  return (
    <li className={inspected ? 'savedTab inspectedTab' : 'savedTab'} draggable={movable} onDragStart={onDragStart} onDragEnd={onDragEnd}
      onContextMenu={event => {
        if (!onContextMenu || !(event.target instanceof HTMLElement)) return;
        if (event.target.closest('.savedTabActions')) return;
        onContextMenu(event);
      }}>
      {fullPage && <TabIcon url={tab.url} label={hostname} />}
      <span className="tabIdentity">
        {onInspect ? <button className="tabSelect" type="button" aria-pressed={inspected} onClick={onInspect}>{tab.title}</button> :
          <a href={tab.url} target="_blank" rel="noreferrer" draggable={false}>{tab.title}</a>}
        <small>{fullPage ? hostname : tab.url}</small>
      </span>
      <div className="savedTabActions">
        {fullPage ? <ActionMenu label={`Actions for ${tab.title}`} actions={[
          ...(onInspect ? [{ label: 'Show details', run: onInspect }] : []),
          ...destinations.map(workspace => ({ label: `Move to ${workspace.name}`, disabled: busy, run: () => onMove(workspace.id) })),
          { label: 'Remove saved tab', disabled: busy, destructive: true, run: onRemove },
        ]}>⋯</ActionMenu> : <>
        {onInspect && <button type="button" aria-label={`Inspect ${tab.title}`} aria-pressed={inspected} onClick={onInspect}>Info</button>}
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
        <button type="button" disabled={busy} onClick={onRemove}
          aria-label={`Remove ${tab.title} from workspace`}>Remove</button>
        </>}
      </div>
      {fullPage && <a className="tabOpen" href={tab.url} target="_blank" rel="noreferrer" draggable={false}
        aria-label={`Open ${tab.title} in a new tab`}>↗</a>}
    </li>
  );
}
