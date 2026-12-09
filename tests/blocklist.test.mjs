import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.chrome = { storage: { local: {}, onChanged: { addListener() {}, removeListener() {} } } };
const { isBlockedUrl, normalizeHostname } = await import('../services/blocklist.ts');

test('normalizes domains and full website URLs', () => {
  assert.equal(normalizeHostname(' Example.COM. '), 'example.com');
  assert.equal(normalizeHostname('https://www.example.com/path?q=1'), 'www.example.com');
  assert.throws(() => normalizeHostname('chrome://settings'), /HTTP and HTTPS/);
  assert.throws(() => normalizeHostname('not a domain'), /valid website/);
});

test('blocks a domain and its subdomains without matching lookalikes', () => {
  const sites = [{ hostname: 'example.com' }];
  assert.equal(isBlockedUrl('https://example.com/page', sites), true);
  assert.equal(isBlockedUrl('https://news.example.com/', sites), true);
  assert.equal(isBlockedUrl('https://notexample.com/', sites), false);
  assert.equal(isBlockedUrl('chrome://example.com', sites), false);
});
