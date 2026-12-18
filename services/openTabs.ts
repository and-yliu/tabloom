import type { LiveTab, Workspace } from './workspaces';

export type TabFilter = 'All' | 'Unsaved' | 'Duplicates';

export function openTabIndex(tabs: LiveTab[], workspaces: Workspace[]) {
  const locations = new Map<string, Workspace[]>();
  for (const workspace of workspaces) {
    for (const url of new Set(workspace.tabs.map(tab => tab.url))) {
      const saved = locations.get(url) ?? [];
      saved.push(workspace);
      locations.set(url, saved);
    }
  }
  const counts = new Map<string, number>();
  for (const tab of tabs) counts.set(tab.url, (counts.get(tab.url) ?? 0) + 1);
  return {
    locations,
    filters: {
      All: tabs,
      Unsaved: tabs.filter(tab => !locations.has(tab.url)),
      Duplicates: tabs.filter(tab => counts.get(tab.url)! > 1),
    },
  };
}

export function windowSections(tabs: LiveTab[], currentId?: number) {
  const sections = new Map<number, LiveTab[]>();
  if (currentId !== undefined) sections.set(currentId, []);
  for (const tab of tabs) {
    const group = sections.get(tab.windowId) ?? [];
    group.push(tab);
    sections.set(tab.windowId, group);
  }
  return Array.from(sections, ([id, tabs], index) => ({
    id, tabs, name: id === currentId ? 'This window' : `Window ${index + 1}`,
  }));
}
