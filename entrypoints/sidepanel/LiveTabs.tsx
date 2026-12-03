import { useState } from 'react';
import type { LiveWindow, LiveTab, Workspace } from '../../services/workspaces';

export type LiveSelection = {
  tabs: LiveTab[];
  groupId?: number;
  destinationId: string;
  name: string;
  skipDuplicates: boolean;
};

type Props = {
  window: LiveWindow;
  workspaces: Workspace[];
  disabled: boolean;
  onFocus: (tab: LiveTab) => void;
  onSave: (selection: LiveSelection) => Promise<boolean>;
};

export default function LiveTabs({ window, workspaces, disabled, onFocus, onSave }: Props) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(new Map<number, string>());
  const [groupId, setGroupId] = useState<number>();
  const [destinationId, setDestinationId] = useState('');
  const [name, setName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const term = query.trim().toLowerCase();
  const visible = window.tabs.filter(tab => tab.title.toLowerCase().includes(term) || tab.url.toLowerCase().includes(term));
  const group = window.groups.find(group => group.id === groupId);
  const tabs = groupId === undefined
    ? window.tabs.filter(tab => selected.get(tab.id) === tab.url)
    : window.tabs.filter(tab => tab.groupId === group?.id);
  const saveName = name.trim() || group?.name || '';

  function selectTabs(tabs: LiveTab[], checked: boolean) {
    setGroupId(undefined);
    setSelected(current => {
      const next = new Map(current);
      for (const tab of tabs) {
        if (checked) next.set(tab.id, tab.url);
        else next.delete(tab.id);
      }
      return next;
    });
  }

  return (
    <details className="liveTabs">
      <summary>Find and save open tabs</summary>
      <input className="liveSearch" type="search" aria-label="Search open tabs" placeholder="Search open tabs"
        value={query} onChange={event => setQuery(event.currentTarget.value)} />
      {window.groups.length > 0 && (
        <label className="stack">
          Save Chrome group
          <select value={groupId ?? ''} disabled={disabled} onChange={event => {
            const value = event.currentTarget.value;
            setGroupId(value === '' ? undefined : Number(value));
            setName('');
          }}>
            <option value="">Select individual tabs</option>
            {window.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
      )}
      <div className="actions">
        <button type="button" disabled={disabled || !visible.length} onClick={() => selectTabs(visible, true)}>Select shown</button>
        <button type="button" disabled={disabled || !tabs.length} onClick={() => {
          setGroupId(undefined);
          setSelected(new Map());
        }}>Clear selection</button>
        <span className="muted" role="status">{tabs.length} selected</span>
      </div>
      <ul className="liveTabList">
        {visible.map(tab => (
          <li key={tab.id}>
            <input type="checkbox" aria-label={`Select ${tab.title}`} disabled={disabled || groupId !== undefined}
              checked={groupId === undefined ? selected.get(tab.id) === tab.url : tab.groupId === group?.id}
              onChange={event => selectTabs([tab], event.currentTarget.checked)} />
            <div>
              <button className="workspaceTitle" type="button" onClick={() => onFocus(tab)} disabled={disabled}>{tab.title}</button>
              <small title={tab.url}>{tab.url}</small>
            </div>
          </li>
        ))}
      </ul>
      {!visible.length && <p className="muted">No open tabs match.</p>}
      {tabs.length > 0 && (
        <form className="selectionForm" onSubmit={async event => {
          event.preventDefault();
          if (disabled || (!destinationId && !saveName)) return;
          if (await onSave({ tabs, groupId, destinationId, name: saveName, skipDuplicates })) {
            setSelected(new Map());
            setGroupId(undefined);
            setName('');
          }
        }}>
          <label className="stack">Save to
            <select value={destinationId} disabled={disabled} onChange={event => setDestinationId(event.currentTarget.value)}>
              <option value="">New workspace</option>
              {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
            </select>
          </label>
          {!destinationId && <label className="stack">New workspace name
            <input value={name} placeholder={group?.name} disabled={disabled} onChange={event => setName(event.currentTarget.value)} />
          </label>}
          <label className="checkLabel">
            <input type="checkbox" checked={skipDuplicates} disabled={disabled}
              onChange={event => setSkipDuplicates(event.currentTarget.checked)} /> Skip duplicate URLs
          </label>
          <button className="primary" disabled={disabled || (!destinationId && !saveName)}>
            {groupId === undefined ? 'Save selected tabs' : 'Save Chrome group'}
          </button>
        </form>
      )}
    </details>
  );
}
