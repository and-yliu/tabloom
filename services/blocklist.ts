import { browser } from 'wxt/browser';

export type BlockedSite = { hostname: string };

const key = 'blocked-sites.v1';

export function normalizeHostname(value: string) {
  const candidate = value.trim();
  if (!candidate) throw new Error('Enter a website or domain.');

  let url: URL;
  try {
    url = new URL(candidate.includes('://') ? candidate : `https://${candidate}`);
  } catch {
    throw new Error('Enter a valid website, such as example.com.');
  }

  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Only HTTP and HTTPS websites can be blocked.');
  }
  return url.hostname.toLowerCase().replace(/\.$/, '');
}

export function isBlockedUrl(value: string, sites: BlockedSite[]) {
  let hostname: string;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return false;
    hostname = url.hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return false;
  }
  return sites.some(site => hostname === site.hostname || hostname.endsWith(`.${site.hostname}`));
}

export async function loadBlocklist(): Promise<BlockedSite[]> {
  return (await browser.storage.local.get(key))[key] as BlockedSite[] ?? [];
}

export async function saveBlocklist(sites: BlockedSite[], previous: BlockedSite[]) {
  return navigator.locks.request('tabloom-blocklist', async () => {
    const latest = await loadBlocklist();
    if (JSON.stringify(latest) !== JSON.stringify(previous)) return latest;
    await browser.storage.local.set({ [key]: sites });
    return null;
  });
}

export function subscribeToBlocklist(onChange: (sites: BlockedSite[]) => void) {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[key]) onChange(changes[key].newValue as BlockedSite[] ?? []);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
