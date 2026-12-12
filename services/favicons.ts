import { browser } from 'wxt/browser';
import { safeUrl } from './workspaces';

export function cachedFaviconUrl(pageUrl: string, size: 32 | 48) {
  if (!safeUrl(pageUrl)) return undefined;
  try {
    const url = new URL('/_favicon/', browser.runtime.getURL('/workspace.html'));
    url.searchParams.set('pageUrl', pageUrl);
    url.searchParams.set('size', String(size));
    return url.href;
  } catch {
    return undefined;
  }
}
