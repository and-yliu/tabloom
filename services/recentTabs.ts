import { browser, type Browser } from 'wxt/browser';

export type RecentTab = { url: string; title: string; visitedAt: number };
const historyAccess: Browser.permissions.Permissions = { permissions: ['history'] };

export const requestHistory = () => browser.permissions.request(historyAccess);
export const openExtensions = () => browser.tabs.create({ url: 'chrome://extensions/' });

export async function recentTabs(query: string): Promise<RecentTab[] | 'private' | 'permission' | 'reload'> {
  if (browser.extension.inIncognitoContext) return 'private';

  // An unpacked extension can serve a rebuilt page while Chrome still uses the old manifest.
  const { permissions, optional_permissions } = browser.runtime.getManifest();
  if (!optional_permissions?.includes('history') && !permissions?.includes('history')) return 'reload';
  if (!await browser.permissions.contains(historyAccess)) return 'permission';
  if (!browser.history?.search) return 'reload';

  const results = await browser.history.search({ text: query.trim(), startTime: 0, maxResults: 200 });
  return results.flatMap(({ url, title, lastVisitTime }) =>
    url && /^https?:\/\//i.test(url) && lastVisitTime
      ? [{ url, title: title?.trim() || url, visitedAt: lastVisitTime }]
      : []
  ).sort((a, b) => b.visitedAt - a.visitedAt);
}

export function watchHistoryAccess(onChange: (granted: boolean) => void) {
  const changed = (details: { permissions?: string[] }) => {
    if (details.permissions?.includes('history')) onChange(true);
  };
  const removed = (details: { permissions?: string[] }) => {
    if (details.permissions?.includes('history')) onChange(false);
  };
  browser.permissions.onRemoved.addListener(removed);
  browser.permissions.onAdded.addListener(changed);
  return () => {
    browser.permissions.onRemoved.removeListener(removed);
    browser.permissions.onAdded.removeListener(changed);
  };
}
