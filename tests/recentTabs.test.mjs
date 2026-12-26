import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

globalThis.chrome = {};
const { recentTabs, requestHistory, openExtensions } = await import('../services/recentTabs.ts');

beforeEach(() => {
  chrome.extension = { inIncognitoContext: false };
  chrome.runtime = { getManifest: () => ({ optional_permissions: ['history'] }) };
  chrome.permissions = { contains: async () => false };
  chrome.history = undefined;
});

test('a stale unpacked manifest offers an extension reload before requesting access', async () => {
  chrome.runtime.getManifest = () => ({ permissions: ['tabs', 'storage'] });
  chrome.permissions.contains = () => assert.fail('Chrome has not registered the permission yet');
  assert.equal(await recentTabs(''), 'reload');
  chrome.tabs = { create: async options => options };
  assert.deepEqual(await openExtensions(), { url: 'chrome://extensions/' });
});

test('history stays opt-in and a grant works without a permission change event', async () => {
  assert.equal(await recentTabs(''), 'permission');
  chrome.permissions.request = async details => {
    assert.deepEqual(details, { permissions: ['history'] });
    return false;
  };
  assert.equal(await requestHistory(), false);
  assert.equal(await recentTabs(''), 'permission');
  chrome.permissions.request = async () => {
    chrome.permissions.contains = async () => true;
    chrome.history = { search: async () => [] };
    return true;
  };
  assert.equal(await requestHistory(), true);
  assert.deepEqual(await recentTabs(''), []);
});

test('history is never read in Incognito', async () => {
  chrome.extension.inIncognitoContext = true;
  chrome.permissions.contains = async () => true;
  chrome.history = { search: () => assert.fail('Cannot search in Incognito') };
  assert.equal(await recentTabs(''), 'private');
});

test('granted permission with no history API offers reload instead of a failed search', async () => {
  chrome.permissions.contains = async () => true;
  assert.equal(await recentTabs(''), 'reload');
});

test('searches past pages newest first and excludes internal and incomplete entries', async () => {
  chrome.permissions.contains = async () => true;
  chrome.history = { search: async query => {
    assert.deepEqual(query, { text: 'docs', startTime: 0, maxResults: 200 });
    return [
      { url: 'https://docs.example/', title: ' Docs ', lastVisitTime: 10 },
      { url: 'chrome://history/', lastVisitTime: 30 },
      { url: 'https://docs.example/missing' },
      { url: 'http://docs.example/next', lastVisitTime: 20 },
      { lastVisitTime: 40 },
    ];
  } };
  assert.deepEqual(await recentTabs(' docs '), [
    { url: 'http://docs.example/next', title: 'http://docs.example/next', visitedAt: 20 },
    { url: 'https://docs.example/', title: 'Docs', visitedAt: 10 },
  ]);
});

test('history permission changes distinguish grants and revocations and unsubscribe cleanly', async () => {
  const { watchHistoryAccess } = await import('../services/recentTabs.ts');
  function event() {
    const callbacks = new Set();
    return {
      addListener: callback => callbacks.add(callback),
      removeListener: callback => callbacks.delete(callback),
      fire: permission => callbacks.forEach(callback => callback({ permissions: [permission] })),
    };
  }
  chrome.permissions.onAdded = event();
  chrome.permissions.onRemoved = event();
  const access = [];
  const stop = watchHistoryAccess(granted => access.push(granted));
  chrome.permissions.onAdded.fire('history');
  chrome.permissions.onRemoved.fire('tabs');
  chrome.permissions.onRemoved.fire('history');
  stop();
  chrome.permissions.onAdded.fire('history');
  assert.deepEqual(access, [true, false]);
});
