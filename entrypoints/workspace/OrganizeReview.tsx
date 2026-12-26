import { useState } from 'react';
import { organizeTabs, savedLocations } from '../../services/organize';
import type { SavedTab, Workspace } from '../../services/workspaces';
import { WorkspaceSaveActions } from './SelectionBar';

type Props = {
  tabs: SavedTab[];
  workspaces: Workspace[];
  busy: boolean;
  onSave: (tabs: SavedTab[], name: string, destinationId: string) => Promise<Workspace | undefined>;
  onCancel: () => void;
};

const unassigned = -1;
const saved = -2;

export default function OrganizeReview({ tabs, workspaces, busy, onSave, onCancel }: Props) {
  const [suggestions] = useState(() => organizeTabs(tabs));
  const [names, setNames] = useState(() => suggestions.map(group => group.name));
  const [finished, setFinished] = useState<Record<number, string>>({});
  const [assignments, setAssignments] = useState(() => {
    const values = tabs.map(() => unassigned);
    for (const [group, suggestion] of suggestions.entries()) {
      for (const index of suggestion.indices) values[index] = group;
    }
    return values;
  });
  const indices = tabs.map((_, index) => index);
  const remaining = indices.filter(index => assignments[index] === unassigned);
  const duplicateIndices = new Set<number>();
  const seen = new Set<string>();
  for (const [index, tab] of tabs.entries()) {
    if (seen.has(tab.url)) duplicateIndices.add(index);
    seen.add(tab.url);
  }

  function renderTab(index: number) {
    const tab = tabs[index];
    const locations = savedLocations(tab, workspaces);
    return (
      <li key={index}>
        <strong className="reviewTitle">{tab.title}</strong>
        <small title={tab.url}>{tab.url}</small>
        {locations.length > 0 && <small>Already saved in {locations.map(workspace => workspace.name).join(', ')}</small>}
        {duplicateIndices.has(index) && <small>Same URL as another open tab</small>}
        <select aria-label={`Group for ${tab.title}`} value={assignments[index]} disabled={busy}
          onChange={event => {
            const group = Number(event.currentTarget.value);
            setAssignments(current => current.map((item, position) => position === index ? group : item));
          }}>
          <option value={unassigned}>Unassigned</option>
          {names.map((name, group) => !(group in finished) &&
            <option key={group} value={group}>{name.trim() || `Group ${group + 1}`}</option>)}
        </select>
      </li>
    );
  }

  return (
    <section aria-labelledby="organize-title" className="organizeReview">
      <h2 id="organize-title">Review suggested workspaces</h2>
      {!suggestions.length && <p className="muted">No strong matches. You can create a group or save a selection from the open tab list.</p>}
      {names.map((name, group) => {
        const members = indices.filter(index => assignments[index] === group);
        if (group in finished) return <p key={group} className="muted sessionSummary" role="status">Saved to {finished[group]}.</p>;
        return (
          <article key={group}>
            <label className="stack">Group name
              <input value={name} disabled={busy} onChange={event => {
                const value = event.currentTarget.value;
                setNames(current => current.map((item, index) => index === group ? value : item));
              }} />
            </label>
            <p className="muted">{members.length} tabs</p>
            <p className="muted sessionSummary">{members.slice(0, 2).map(index => tabs[index].title).join(' · ')}</p>
            <details>
              <summary>Review tabs</summary>
              <ul>{members.map(renderTab)}</ul>
            </details>
            <WorkspaceSaveActions workspaces={workspaces} disabled={busy || !members.length} onSave={async destinationId => {
              const result = await onSave(members.map(index => tabs[index]), name.trim(), destinationId);
              if (!result) return;
              setFinished(current => ({ ...current, [group]: result.name }));
              setAssignments(current => current.map(item => item === group ? saved : item));
            }} />
          </article>
        );
      })}
      {remaining.length > 0 && <details className="unassigned"><summary>Unassigned tabs ({remaining.length})</summary><ul>{remaining.map(renderTab)}</ul></details>}
      <div className="actions">
        <button disabled={busy || !remaining.length} onClick={() => setNames(current => [...current, ''])}>New group</button>
        <button disabled={busy} onClick={onCancel}>Done reviewing</button>
      </div>
    </section>
  );
}
