import { browser } from 'wxt/browser';

export type BlockedSite = { hostname: string; expiresAt?: number };
export type BlockDuration = 'hour' | 'today' | 'day' | 'week' | 'never';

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
  const now = Date.now();
  return sites.some(site => (!site.expiresAt || site.expiresAt > now) &&
    (hostname === site.hostname || hostname.endsWith(`.${site.hostname}`)));
}

export function expiryFromDuration(duration: BlockDuration, now = Date.now()) {
  if (duration === 'never') return undefined;
  if (duration === 'today') {
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return end.getTime();
  }
  const hours = duration === 'hour' ? 1 : duration === 'day' ? 24 : 24 * 7;
  return now + hours * 60 * 60 * 1000;
}

export function expiryFromLocalDateTime(value: string, now = Date.now()) {
  const expiresAt = new Date(value).getTime();
  if (!Number.isFinite(expiresAt)) throw new Error('Choose a valid expiry date and time.');
  if (expiresAt <= now) throw new Error('Choose an expiry time in the future.');
  return expiresAt;
}

export const activeBlockedSites = (sites: BlockedSite[], now = Date.now()) =>
  sites.filter(site => !site.expiresAt || site.expiresAt > now);

export async function loadBlocklist(): Promise<BlockedSite[]> {
  return (await browser.storage.local.get(key))[key] as BlockedSite[] ?? [];
}

export async function saveBlocklist(sites: BlockedSite[], previous: BlockedSite[]) {
  return navigator.locks.request('tabloom-blocklist', async () => {
    const latest = await loadBlocklist();
    // Storage can return the same fields in a different key order.
    const unchanged = latest.length === previous.length && latest.every((site, index) =>
      site.hostname === previous[index]?.hostname && site.expiresAt === previous[index]?.expiresAt
    );
    if (!unchanged) return latest;
    await browser.storage.local.set({ [key]: sites });
    return null;
  });
}

export async function removeExpiredBlocks(now = Date.now()) {
  return navigator.locks.request('tabloom-blocklist', async () => {
    const latest = await loadBlocklist();
    const active = activeBlockedSites(latest, now);
    if (active.length !== latest.length) await browser.storage.local.set({ [key]: active });
    return active;
  });
}

export function subscribeToBlocklist(onChange: (sites: BlockedSite[]) => void) {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[key]) onChange(changes[key].newValue as BlockedSite[] ?? []);
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
