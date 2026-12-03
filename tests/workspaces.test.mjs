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
const { subscribeToCurrentTabs } = await import('../services/workspaces.ts');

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
