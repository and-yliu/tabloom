import type { DragEvent, MouseEvent } from 'react';
import { safeUrl, type SavedTab, type Workspace } from '../../services/workspaces';
import TabIcon from '../../components/TabIcon';
import ActionMenu from '../../components/ActionMenu';

type Props = {
  tab: SavedTab;
  inspected: boolean;
  onInspect: () => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
  destinations: Workspace[];
  busy: boolean;
  onMove: (destinationId: string) => void;
  onRemove: () => void;
  onDragStart: (event: DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
};

export default function SavedTabRow({ tab, inspected, onInspect, onContextMenu, destinations, busy, onMove, onRemove, onDragStart, onDragEnd }: Props) {
  const movable = destinations.length > 0 && !busy;
  const hostname = (() => { try { return new URL(tab.url).hostname.replace(/^www\./, ''); } catch { return tab.url; } })();

  return (
    <li className={inspected ? 'savedTab inspectedTab' : 'savedTab'} draggable={movable} onDragStart={onDragStart} onDragEnd={onDragEnd}
      onContextMenu={event => {
        if (event.target instanceof Element && event.target.closest('.savedTabActions')) return;
        onContextMenu(event);
      }}>
      <TabIcon url={tab.url} label={hostname} />
      <span className="tabIdentity">
        <button className="tabSelect" type="button" aria-pressed={inspected} onClick={onInspect}>{tab.title}</button>
        <small>{hostname}</small>
      </span>
      <div className="savedTabActions">
        <ActionMenu label={`Actions for ${tab.title}`} actions={[
          { label: 'Show details', run: onInspect },
          ...destinations.map(workspace => ({ label: `Move to ${workspace.name}`, disabled: busy, run: () => onMove(workspace.id) })),
          { label: 'Remove saved tab', disabled: busy, destructive: true, run: onRemove },
        ]}>⋯</ActionMenu>
      </div>
      {safeUrl(tab.url) && <a className="tabOpen" href={tab.url} target="_blank" rel="noreferrer" draggable={false}
        aria-label={`Open ${tab.title} in a new tab`}>↗</a>}
    </li>
  );
}
