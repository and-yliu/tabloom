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
const { closeDuplicateTabs, planDuplicateClose, restore, save, subscribeToCurrentTabs, subscribeToWorkspaces, withoutSavedTab } = await import('../services/workspaces.ts');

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

test('storage field order does not cause a conflict, but a changed workspace does', async () => {
  const key = 'workspaces.v1';
  const tab = { url: 'https://example.com/', title: 'Example' };
  const original = { id: 'one', name: 'One', tabs: [tab], updatedAt: 1, appearance: { icon: 'diamond', color: 'blue' } };
  let stored = [{ appearance: { color: 'blue', icon: 'diamond' }, updatedAt: 1, tabs: [{ title: tab.title, url: tab.url }], name: 'One', id: 'one' }];
  const next = [{ ...original, name: 'Renamed' }];
  const previousStorage = chrome.storage;
  const locks = Object.getOwnPropertyDescriptor(navigator, 'locks');
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_name, operation) => operation() } });
  chrome.storage = {
    local: {
      get: async () => ({ [key]: stored }),
      set: async values => { stored = values[key]; },
    },
  };
  try {
    assert.equal(await save(next, [original]), null);
    assert.deepEqual(stored, next);
    assert.deepEqual(await save([original], [original]), next);
    assert.deepEqual(stored, next);
  } finally {
    chrome.storage = previousStorage;
    if (locks) Object.defineProperty(navigator, 'locks', locks);
    else delete navigator.locks;
  }
});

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

test('removing a saved tab clears the starting tab only when its last copy is removed', () => {
  const url = 'https://example.com/start';
  const workspace = {
    id: 'project', name: 'Project', updatedAt: 1, note: 'Follow up', startingUrl: url,
    tabs: [{ title: 'First', url }, { title: 'Second', url }],
  };

  const oneLeft = withoutSavedTab(workspace, 0, 2);
  assert.deepEqual(oneLeft.tabs, [workspace.tabs[1]]);
  assert.equal(oneLeft.startingUrl, url);

  const empty = withoutSavedTab(oneLeft, 0, 3);
  assert.deepEqual(empty, { id: 'project', name: 'Project', updatedAt: 3, note: 'Follow up', tabs: [] });
  assert.equal(workspace.tabs.length, 2);
});

test('duplicate closing keeps protected tabs and the most recent unprotected copy', async () => {
  const a = 'https://example.com/a';
  const b = 'https://example.com/b';
  const tabs = [
    { id: 1, url: a, active: true },
    { id: 2, url: a, pinned: true },
    { id: 3, url: a, lastAccessed: 100 },
    { id: 4, url: b, lastAccessed: 10 },
    { id: 5, url: b, lastAccessed: 20 },
    { id: 6, url: b + '?draft=1' },
    { id: 7, url: b, pendingUrl: b + '/new' },
    { id: 8, url: b, windowId: 99 },
  ].map(tab => ({ windowId: 12, ...tab }));
  const requests = [];
  const removed = [];
  chrome.tabs.query = async filter => { requests.push(filter); return tabs; };
  chrome.tabs.remove = async ids => { removed.push(...ids); };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: async (_name, run) => run() } });

  const plan = await planDuplicateClose();
  assert.deepEqual(plan, { windowId: 12, tabs: [{ id: 3, url: a }, { id: 4, url: b }] });
  await closeDuplicateTabs(plan);
  assert.deepEqual(requests, [{ currentWindow: true }, { windowId: 12 }]);
  assert.deepEqual(removed, [3, 4]);

  tabs[2].url = 'https://example.com/now-unique';
  await assert.rejects(closeDuplicateTabs(plan), /duplicate tabs changed/);
  assert.deepEqual(removed, [3, 4]);
});
