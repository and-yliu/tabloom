import { browser } from 'wxt/browser';
export type SavedTab = { title: string; url: string };
export type Workspace = { id: string; name: string; tabs: SavedTab[]; updatedAt: number };
const key = 'workspaces.v1';
export const safeUrl = (url: string) => /^https?:\/\//i.test(url);
export async function load(): Promise<Workspace[]> { return (await browser.storage.local.get(key))[key] as Workspace[] ?? []; }
export async function save(items: Workspace[]) { await browser.storage.local.set({ [key]: items }); }
export async function currentTabs(): Promise<SavedTab[]> {
  const tabs = await browser.tabs.query({ currentWindow: true });
  return tabs.flatMap(t => t.url && safeUrl(t.url) ? [{ title: t.title || t.url, url: t.url }] : []);
}
export async function restore(workspace: Workspace) {
  const urls = workspace.tabs.map(t => t.url).filter(safeUrl);
  if (!urls.length) throw new Error('No restorable web pages.');
  await browser.windows.create({ url: urls });
}
