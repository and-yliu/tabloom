import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openTabIndex, windowSections } from '../services/openTabs.ts';

globalThis.chrome = {};
const { checkedSelection, currentTabs, planDuplicateClose, closeDuplicateTabs } = await import('../services/workspaces.ts');

const tabs = [
  { id: 1, windowId: 4, groupId: -1, url: 'https://example.com/', title: 'First' },
  { id: 2, windowId: 7, groupId: 8, url: 'https://example.com/', title: 'Other copy' },
  { id: 3, windowId: 7, groupId: 8, url: 'https://example.com/?page=2', title: 'Second' },
];

test('workspace matches are exact, deduplicated per workspace and counted across windows', () => {
  const saved = [{ name: 'A', tabs: [tabs[0], tabs[1]] }, { name: 'B', tabs: [tabs[1]] }];
  const { filters, locations } = openTabIndex(tabs, saved);
  assert.deepEqual(locations.get(tabs[0].url), saved);
  assert.deepEqual(filters.Unsaved, [tabs[2]]);
  assert.deepEqual(filters.Duplicates, tabs.slice(0, 2));
  assert.deepEqual(openTabIndex(tabs.slice(1), saved).filters.Duplicates, []);
  assert.deepEqual(windowSections(tabs, 7), [
    { id: 7, name: 'This window', tabs: tabs.slice(1) },
    { id: 4, name: 'Window 2', tabs: [tabs[0]] },
  ]);
});

test('tab scope defaults to the current window and omits internal pages in both scopes', async () => {
  chrome.tabs = { query: async options => [
    ...(options.currentWindow ? tabs.slice(0, 1) : tabs),
    { id: 99, windowId: 4, url: 'chrome://settings/' },
  ] };
  assert.deepEqual(await currentTabs(), [tabs[0]]);
  assert.deepEqual(await currentTabs(true), tabs);
});

test('saving across windows checks current URLs and verifies Chrome group membership', () => {
  assert.deepEqual(checkedSelection(tabs, [tabs[2], tabs[0]]), [tabs[0], tabs[2]]);
  assert.deepEqual(checkedSelection(tabs, tabs.slice(1), 8), tabs.slice(1));
  assert.throws(() => checkedSelection(tabs, [tabs[2]], 8), /changed/);
  assert.throws(() => checkedSelection(tabs, [{ ...tabs[1], url: 'https://old.example/' }]), /changed/);
  assert.throws(() => checkedSelection(tabs.slice(1), tabs), /changed/);
});

test('cross-window cleanup protects active copies and aborts if the reviewed copy becomes pinned', async () => {
  const live = tabs.map(tab => ({ ...tab, active: tab.id === 2 }));
  const removed = [];
  chrome.tabs = {
    query: async options => options.currentWindow ? live.slice(0, 1) : live,
    remove: async ids => removed.push(...ids),
  };
  navigator.locks ??= { request: (_, run) => run() };
  assert.equal(await planDuplicateClose(), undefined);
  const plan = await planDuplicateClose(true);
  assert.deepEqual(plan.tabs, [{ id: 1, url: tabs[0].url }]);
  live[0].pinned = true;
  await assert.rejects(closeDuplicateTabs(plan), /changed/);
  assert.deepEqual(removed, []);
  live[0].pinned = false;
  await closeDuplicateTabs(plan);
  assert.deepEqual(removed, [1]);
});
