import { useMemo, useState } from 'react';
import { matchingWorkspace } from '../../services/organize';
import type { SavedTab, Workspace } from '../../services/workspaces';

type Props = {
  tabs: SavedTab[];
  workspaces: Workspace[];
  busy: boolean;
  onAccept: (tab: SavedTab, workspace: Workspace) => void;
};

export default function WorkspaceSuggestions({ tabs, workspaces, busy, onAccept }: Props) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const suggestions = useMemo(() => {
    const uniqueTabs = [...new Map(tabs.map(tab => [tab.url, tab])).values()];
    return uniqueTabs.flatMap(tab => {
      if (dismissed.has(tab.url)) return [];
      const workspace = matchingWorkspace(tab, workspaces);
      return workspace ? [{ tab, workspace }] : [];
    });
  }, [tabs, workspaces, dismissed]);

  if (!suggestions.length) return null;

  return (
    <details className="workspaceSuggestions">
      <summary>Workspace suggestions ({suggestions.length})</summary>
      <ul>
        {suggestions.map(({ tab, workspace }) => (
          <li key={tab.url}>
            <strong className="reviewTitle">{tab.title}</strong>
            <small title={tab.url}>{tab.url}</small>
            <div className="actions">
              <button disabled={busy} onClick={() => onAccept(tab, workspace)}>Save to {workspace.name}</button>
              <button disabled={busy} aria-label={`Dismiss suggestion for ${tab.title}`}
                onClick={() => setDismissed(current => new Set([...current, tab.url]))}>Dismiss</button>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
