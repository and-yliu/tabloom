import { browser, type Browser } from 'wxt/browser';
export type SavedTab = { title: string; url: string };
export type LiveTab = SavedTab & { id: number; windowId: number; groupId: number };
export type LiveWindow = { tabs: LiveTab[]; groups: { id: number; name: string }[] };
export type ResumeContext = { note?: string; startingUrl?: string };
export type RestoreTarget = 'group' | 'window';
export type WorkspaceAppearance = {
  color?: 'sage' | 'lavender' | 'blue' | 'amber';
  icon?: 'circle' | 'square' | 'diamond' | 'star' | { emoji: string };
};

export function workspaceEmoji(input: string): string | undefined {
  const value = input.trim();
  // Match a whole emoji sequence, including flags, skin tones and joined characters.
  const emoji = /^\p{RGI_Emoji}$/v;
  if (emoji.test(value)) return value;
  // Some symbols, such as a plain heart, are pasted without emoji presentation.
  if (emoji.test(value + '\uFE0F')) return value + '\uFE0F';
}

export type Workspace = ResumeContext & {
  id: string;
  name: string;
  tabs: SavedTab[];
  updatedAt: number;
  appearance?: WorkspaceAppearance;
};
const key = 'workspaces.v1';
export const isIncognito = () => browser.extension.inIncognitoContext;
export const safeUrl = (url: string) => /^https?:\/\//i.test(url);
type BrowserTab = Browser.tabs.Tab;
type DuplicateTab = { id: number; url: string };
export type DuplicatePlan = { windowId: number | null; tabs: DuplicateTab[] };
export async function load(): Promise<Workspace[]> { return (await browser.storage.local.get(key))[key] as Workspace[] ?? []; }

export function subscribeToWorkspaces(onChange: (items: Workspace[]) => void) {
  const event = browser.storage.onChanged;
  const listener: Parameters<typeof event.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[key]) onChange(changes[key].newValue as Workspace[] ?? []);
  };
  event?.addListener(listener);
  return () => event?.removeListener(listener);
}

export type WorkspacePage =
  | { kind: 'collections' | 'window' | 'recent' | 'blocked' | 'settings' }
  | { kind: 'workspace'; id: string };

export function workspacePageHash(page: WorkspacePage) {
  if (page.kind === 'workspace') return '#workspace/' + encodeURIComponent(page.id);
  return page.kind === 'collections' ? '' : '#' + page.kind;
}

export function workspacePageFromHash(hash: string): WorkspacePage {
  const kind = hash.slice(1);
  if (kind === 'window' || kind === 'recent' || kind === 'blocked' || kind === 'settings') return { kind };
  if (kind.startsWith('workspace/')) {
    try {
      const id = decodeURIComponent(kind.slice('workspace/'.length));
      if (id) return { kind: 'workspace', id };
    } catch {
      // A malformed link can still open the overview.
    }
  }
  return { kind: 'collections' };
}

export function openWorkspacePage(page: WorkspacePage = { kind: 'collections' }) {
  return browser.tabs.create({ url: browser.runtime.getURL('/workspace.html') + workspacePageHash(page) });
}

function workspaceSnapshot(items: Workspace[]) {
  return JSON.stringify(items, (_key, value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    const fields = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(fields).sort().map(key => [key, fields[key]]));
  });
}

export async function save(items: Workspace[], previous: Workspace[]): Promise<Workspace[] | null> {
  return navigator.locks.request('tabloom-workspaces', async () => {
    const latest = await load();
    if (workspaceSnapshot(latest) !== workspaceSnapshot(previous)) return latest;
    await browser.storage.local.set({ [key]: items });
    return null;
  });
}
export async function currentTabs(allWindows = false): Promise<LiveTab[]> {
  if (!browser?.tabs?.query) throw new Error('Open Tabloom from the browser extension toolbar to access live tabs.');
  const tabs = await browser.tabs.query(allWindows ? {} : { currentWindow: true });
  return tabs.flatMap(({ id, title, url, windowId, groupId }) =>
    id !== undefined && url && safeUrl(url) ? [{ id, title: title || url, url, windowId, groupId }] : []);
}

function duplicateTabs(tabs: BrowserTab[]): DuplicateTab[] {
  const byUrl = new Map<string, (BrowserTab & DuplicateTab)[]>();
  for (const tab of tabs) {
    const { id, url, pendingUrl } = tab;
    if (id === undefined || !url || !safeUrl(url) || (pendingUrl && pendingUrl !== url)) continue;
    const copies = byUrl.get(url) ?? [];
    copies.push({ ...tab, id, url });
    byUrl.set(url, copies);
  }

  return [...byUrl.values()].flatMap(copies => {
    const keep = copies.find(tab => tab.active || tab.pinned) ?? copies.reduce((latest, tab) =>
      (tab.lastAccessed ?? 0) > (latest.lastAccessed ?? 0) ? tab : latest);
    return copies.filter(tab => tab !== keep && !tab.active && !tab.pinned).map(({ id, url }) => ({ id, url }));
  });
}

export async function planDuplicateClose(allWindows = false): Promise<DuplicatePlan | undefined> {
  const tabs = await browser.tabs.query(allWindows ? {} : { currentWindow: true });
  const windowId = allWindows ? null : tabs[0]?.windowId;
  if (windowId === undefined) return;
  const duplicates = duplicateTabs(tabs.filter(tab => windowId === null || tab.windowId === windowId));
  if (duplicates.length) return { windowId, tabs: duplicates };
}

export async function closeDuplicateTabs(plan: DuplicatePlan) {
  await navigator.locks.request('tabloom-close-duplicates', async () => {
    const tabs = await browser.tabs.query(plan.windowId === null ? {} : { windowId: plan.windowId });
    const latest = new Map(duplicateTabs(tabs.filter(tab => plan.windowId === null || tab.windowId === plan.windowId))
      .map(({ id, url }) => [id, url]));
    if (latest.size !== plan.tabs.length || plan.tabs.some(({ id, url }) => latest.get(id) !== url)) {
      throw new Error('The duplicate tabs changed. Check for duplicates again.');
    }
    await browser.tabs.remove(plan.tabs.map(tab => tab.id));
  });
}

export function checkedSelection(latest: LiveTab[], selected: LiveTab[], groupId?: number) {
  const requested = new Map(selected.map(tab => [tab.id, tab.url]));
  const matched = latest.filter(tab => requested.get(tab.id) === tab.url);
  if (matched.length !== requested.size || (groupId !== undefined &&
    latest.some(tab => (tab.groupId === groupId) !== requested.has(tab.id)))) {
    throw new Error('The open tabs changed. Review your selection and try again.');
  }
  return matched;
}

export function tabSnapshot({ title, url }: SavedTab): SavedTab {
  return { title, url };
}

export function withoutSavedTab(workspace: Workspace, index: number, updatedAt: number): Workspace {
  const tabs = workspace.tabs.filter((_, tabIndex) => tabIndex !== index);
  const updated = { ...workspace, tabs, updatedAt };
  if (!tabs.some(tab => tab.url === updated.startingUrl)) delete updated.startingUrl;
  return updated;
}

export function uniqueTabs(tabs: SavedTab[], existing: SavedTab[] = []) {
  const seen = new Set(existing.map(tab => tab.url));
  return tabs.filter(tab => {
    if (seen.has(tab.url)) return false;
    seen.add(tab.url);
    return true;
  });
}

export type WorkspaceContents =
  | { kind: 'blank' }
  | { kind: 'window'; tabs: LiveTab[] }
  | { kind: 'selection'; tabs: LiveTab[]; allWindows: boolean; groupId?: number }
  | { kind: 'organized'; tabs: SavedTab[] };

export type WorkspaceDraft = {
  name: string;
  appearance: WorkspaceAppearance;
  contents: WorkspaceContents;
  history?: SavedTab[];
  skipDuplicates: boolean;
};

export async function prepareWorkspace({ name, appearance, contents, history = [], skipDuplicates }: WorkspaceDraft): Promise<Workspace> {
  const title = name.trim();
  if (!title) throw new Error('Enter a workspace name.');

  let tabs: SavedTab[] = [];
  if (contents.kind !== 'blank') {
    if (history.length && (isIncognito() || !await browser.permissions.contains({ permissions: ['history'] }))) {
      throw new Error('History access changed. Review your selected pages and try again.');
    }
    if (contents.kind === 'organized') {
      // The organizer works on the snapshots the user reviewed.
      tabs = contents.tabs;
    } else if (contents.kind === 'window' || contents.tabs.length || contents.groupId !== undefined) {
      const latest = await currentTabs(contents.kind === 'selection' && contents.allWindows);
      if (contents.kind === 'window' && latest.length !== contents.tabs.length) {
        throw new Error('The window changed. Review its tabs and try again.');
      }
      tabs = checkedSelection(latest, contents.tabs, contents.kind === 'selection' ? contents.groupId : undefined);
    }
    tabs = [...tabs, ...history];
    if (!tabs.length || tabs.some(tab => !safeUrl(tab.url))) throw new Error('Select a web tab or start empty.');
    tabs = (skipDuplicates ? uniqueTabs(tabs) : tabs).map(tabSnapshot);
  }
  return { id: crypto.randomUUID(), name: title, tabs, appearance, updatedAt: Date.now() };
}

export async function focusTab(tab: LiveTab) {
  await browser.tabs.update(tab.id, { active: true });
  await browser.windows.update(tab.windowId, { focused: true });
}

async function liveWindow(allWindows: boolean): Promise<LiveWindow> {
  const tabs = await currentTabs(allWindows);
  const groupIds = [...new Set(tabs.map(tab => tab.groupId).filter(id => id >= 0))];
  if (!groupIds.length) return { tabs, groups: [] };

  // Membership comes from the tabs; group names are available only with the group API.
  const groups = await browser.tabGroups?.query?.(allWindows ? {} : { windowId: tabs[0].windowId }).catch(() => []);
  const titles = new Map(groups?.map(group => [group.id, group.title?.trim()]));
  return {
    tabs,
    groups: groupIds.map((id, index) => ({ id, name: titles.get(id) || `Chrome group ${index + 1}` })),
  };
}

const groupColors = { sage: 'green', lavender: 'purple', blue: 'blue', amber: 'yellow' } as const;

async function openTabGroup(workspace: Workspace, urls: string[], startingIndex: number) {
  if (!browser.tabs.group || !browser.tabGroups?.update) {
    throw new Error('Tab groups are unavailable. Open the workspace in a new window instead.');
  }
  const { id: windowId } = await browser.windows.getCurrent();
  if (windowId === undefined) throw new Error('Could not find the current window.');

  // Create in saved order and keep the returned IDs, even for repeated URLs.
  async function createTab(index: number) {
    const tab = await browser.tabs.create({ windowId, url: urls[index], active: false }).catch(() => {
      throw new Error(`Opened ${index} of ${urls.length} tabs. No group was created.`);
    });
    if (tab.id === undefined) throw new Error('Could not identify a new tab. Opened tabs were left ungrouped.');
    return tab.id;
  }
  const tabIds: [number, ...number[]] = [await createTab(0)];
  for (let index = 1; index < urls.length; index++) tabIds.push(await createTab(index));

  const groupId = await browser.tabs.group({ tabIds, createProperties: { windowId } }).catch(() => {
    throw new Error('The tabs opened in this window, but Chrome could not group them.');
  });
  const focused = await browser.tabs.update(tabIds[Math.max(0, startingIndex)], { active: true })
    .then(() => true, () => false);
  const color = workspace.appearance?.color;
  await browser.tabGroups.update(groupId, {
    title: workspace.name, ...(color && { color: groupColors[color] }),
  }).catch(() => {
    throw new Error('The tabs opened as a group, but Chrome could not set its name or color.');
  });
  return focused && (!workspace.startingUrl || startingIndex !== -1) ? 'opened' : 'start-unavailable';
}

export async function restore(workspace: Workspace, target: RestoreTarget = 'window') {
  const urls = workspace.tabs.map(t => t.url).filter(safeUrl);
  if (!urls.length) throw new Error('No restorable web pages.');
  const startingIndex = workspace.startingUrl ? urls.indexOf(workspace.startingUrl) : -1;
  if (target === 'group') return openTabGroup(workspace, urls, startingIndex);

  const opened = await browser.windows.create({ url: urls, focused: true });
  if (startingIndex === -1) return workspace.startingUrl ? 'start-unavailable' : 'opened';
  if (opened?.id === undefined) return 'start-unavailable';
  try {
    const tabs = await browser.tabs.query({ windowId: opened.id });
    const startingTab = tabs.find(tab => tab.index === startingIndex);
    if (startingTab?.id === undefined) return 'start-unavailable';
    await browser.tabs.update(startingTab.id, { active: true });
    return 'opened';
  } catch {
    return 'start-unavailable';
  }
}

export function subscribeToCurrentTabs(onWindow: (window: LiveWindow) => void, onError: (error: unknown) => void, allWindows = false) {
  let active = true;
  let revision = 0;

  function refresh() {
    const request = ++revision;
    void liveWindow(allWindows).then(window => {
      if (active && request === revision) onWindow(window);
    }, error => {
      if (active && request === revision) onError(error);
    });
  }

  const tabs = browser?.tabs;
  const groups = browser?.tabGroups;
  const events = [tabs?.onCreated, tabs?.onUpdated, tabs?.onRemoved,
    tabs?.onAttached, tabs?.onDetached, tabs?.onReplaced, tabs?.onMoved,
    groups?.onCreated, groups?.onUpdated, groups?.onRemoved];
  for (const event of events) event?.addListener(refresh);
  refresh();

  return () => {
    active = false;
    for (const event of events) event?.removeListener(refresh);
  };
}
