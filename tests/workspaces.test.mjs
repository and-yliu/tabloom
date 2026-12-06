import assert from 'node:assert/strict';
import { test } from 'node:test';

const listeners = new Set();
const chrome = {
  tabs: {
    query: async () => [{ id: 1, windowId: 2, groupId: 3, url: 'https://example.com/' }],
    onCreated: {
      addListener: listener => listeners.add(listener),
      removeListener: listener => listeners.delete(listener),
    },
  },
};
globalThis.chrome = chrome;
const { restore, subscribeToCurrentTabs, subscribeToWorkspaces } = await import('../services/workspaces.ts');

async function readWindow() {
  let unsubscribe;
  try {
    return await new Promise((resolve, reject) => {
      unsubscribe = subscribeToCurrentTabs(resolve, reject);
    });
  } finally {
    unsubscribe?.();
  }
}

test('live tabs load and grouped tabs stay savable without chrome.tabGroups', async () => {
  const window = await readWindow();
  assert.equal(window.tabs[0].url, 'https://example.com/');
  assert.deepEqual(window.groups, [{ id: 3, name: 'Chrome group 1' }]);
  assert.equal(listeners.size, 0);
});

test('live tabs use native group titles when available', async () => {
  chrome.tabGroups = { query: async () => [{ id: 3, title: 'Research' }] };
  const window = await readWindow();
  assert.deepEqual(window.groups, [{ id: 3, name: 'Research' }]);
  assert.equal(listeners.size, 0);
});

test('restoring focuses the chosen starting tab in the newly created window', async () => {
  const calls = [];
  chrome.windows = { create: async options => { calls.push(['open', options]); return { id: 12 }; } };
  chrome.tabs.query = async options => {
    calls.push(['query', options]);
    return [{ id: 40, index: 0 }, { id: 41, index: 1 }];
  };
  chrome.tabs.update = async (id, options) => { calls.push(['activate', id, options]); };
  const urls = ['https://example.com/first', 'https://example.com/start'];
  const result = await restore({
    tabs: [{ url: 'chrome://settings' }, ...urls.map(url => ({ url }))],
    startingUrl: urls[1],
  });
  assert.equal(result, 'opened');
  assert.deepEqual(calls, [
    ['open', { url: urls, focused: true }],
    ['query', { windowId: 12 }],
    ['activate', 41, { active: true }],
  ]);
});

test('focus failure reports the window was already restored', async () => {
  chrome.tabs.update = async () => { throw new Error('Tab no longer exists'); };
  const result = await restore({ tabs: [{ url: 'https://example.com/first' }], startingUrl: 'https://example.com/first' });
  assert.equal(result, 'start-unavailable');
});

test('storage changes refresh both workspace views without reacting to sync changes', () => {
  const updates = [];
  let listener;
  chrome.storage = { onChanged: {
    addListener: callback => { listener = callback; },
    removeListener: callback => { if (listener === callback) listener = undefined; },
  } };
  const unsubscribe = subscribeToWorkspaces(items => updates.push(items));
  const changes = { 'workspaces.v1': { newValue: [{ name: 'Shared locally', note: 'Next action' }] } };
  listener(changes, 'sync');
  listener(changes, 'local');
  assert.deepEqual(updates, [changes['workspaces.v1'].newValue]);
  unsubscribe();
  assert.equal(listener, undefined);
});
