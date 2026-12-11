import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.chrome = { storage: { local: {}, onChanged: { addListener() {}, removeListener() {} } } };
const { activeBlockedSites, expiryFromDuration, expiryFromLocalDateTime, isBlockedUrl, normalizeHostname } = await import('../services/blocklist.ts');

test('normalizes domains and full website URLs', () => {
  assert.equal(normalizeHostname(' Example.COM. '), 'example.com');
  assert.equal(normalizeHostname('https://www.example.com/path?q=1'), 'www.example.com');
  assert.throws(() => normalizeHostname('chrome://settings'), /HTTP and HTTPS/);
  assert.throws(() => normalizeHostname('not a domain'), /valid website/);
});

test('blocks a domain and its subdomains without matching lookalikes', () => {
  const sites = [{ hostname: 'example.com', expiresAt: Date.now() + 60_000 }];
  assert.equal(isBlockedUrl('https://example.com/page', sites), true);
  assert.equal(isBlockedUrl('https://news.example.com/', sites), true);
  assert.equal(isBlockedUrl('https://notexample.com/', sites), false);
  assert.equal(isBlockedUrl('chrome://example.com', sites), false);
});

test('expired entries stop blocking and duration choices produce expiry times', () => {
  const now = new Date(2026, 11, 10, 12).getTime();
  const sites = [
    { hostname: 'expired.example', expiresAt: now - 1 },
    { hostname: 'active.example', expiresAt: now + 1 },
    { hostname: 'forever.example' },
  ];
  assert.deepEqual(activeBlockedSites(sites, now), sites.slice(1));
  assert.equal(expiryFromDuration('hour', now), now + 60 * 60 * 1000);
  assert.equal(expiryFromDuration('day', now), now + 24 * 60 * 60 * 1000);
  assert.equal(expiryFromDuration('week', now), now + 7 * 24 * 60 * 60 * 1000);
  assert.equal(expiryFromDuration('never', now), undefined);
  assert.equal(new Date(expiryFromDuration('today', now)).getHours(), 23);
});

test('custom expiry accepts a future local date and rejects past or invalid values', () => {
  const now = new Date(2026, 11, 10, 12).getTime();
  const future = '2026-12-10T14:30';
  assert.equal(expiryFromLocalDateTime(future, now), new Date(future).getTime());
  assert.throws(() => expiryFromLocalDateTime('2026-12-10T11:59', now), /future/);
  assert.throws(() => expiryFromLocalDateTime('', now), /valid expiry/);
});
