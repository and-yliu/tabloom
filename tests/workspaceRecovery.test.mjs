import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

globalThis.chrome = {};
const { load, save, restore } = await import('../services/workspaces.ts');
const workspace = {
  id: 'project', name: 'Project', updatedAt: 1, note: 'Finish the draft',
  appearance: { color: 'lavender', icon: 'star' },
  startingUrl: 'https://example.com/draft',
  tabs: [
    { title: 'Reference', url: 'https://example.com/' },
    { title: 'Draft', url: 'https://example.com/draft' },
    { title: 'Another copy', url: 'https://example.com/' },
  ],
};

beforeEach(() => {
  const stored = {};
  chrome.storage = { local: {
    get: async key => ({ [key]: structuredClone(stored[key]) }),
    set: async values => { Object.assign(stored, structuredClone(values)); },
  } };
  // Each panel gets its own snapshot, but writes under the same lock run in order.
  const locks = new Map();
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request(name, run) {
      const next = (locks.get(name) ?? Promise.resolve()).then(run);
      locks.set(name, next.catch(() => {}));
      return next;
    },
  } });
});

test('a fresh panel recovers all saved details and can retry a failed write', async t => {
  assert.deepEqual(await load(), []);
  assert.equal(await save([workspace], []), null);
  const panel = await import('../services/workspaces.ts?reopened');
  const snapshot = await panel.load();
  assert.deepEqual(snapshot, [workspace]);
  const renamed = [{ ...workspace, name: 'Renamed', updatedAt: 2 }];
  t.mock.method(chrome.storage.local, 'set', async () => { throw new Error('Storage full'); }, { times: 1 });
  await assert.rejects(panel.save(renamed, snapshot), /Storage full/);
  assert.deepEqual(await load(), [workspace]);
  assert.equal(await panel.save(renamed, snapshot), null);
  assert.deepEqual(await load(), renamed);
});

test('simultaneous panel edits return the winning snapshot instead of overwriting it', async () => {
  await save([workspace], []);
  const first = await load();
  const second = await load();
  const renamed = [{ ...workspace, name: 'Renamed', updatedAt: 2 }];
  const edited = [{ ...workspace, note: 'Done', updatedAt: 2 }];
  const [result, conflict] = await Promise.all([save(renamed, first), save(edited, second)]);
  assert.equal(result, null);
  assert.deepEqual(conflict, renamed);
  assert.deepEqual(await load(), renamed);
  const reviewed = [{ ...conflict[0], note: 'Done', updatedAt: 3 }];
  assert.equal(await save(reviewed, conflict), null);
  assert.deepEqual(await load(), reviewed);
});

function mockGroupWindow(t) {
  const created = [], groups = [], focused = [], named = [];
  const existing = { id: 1, windowId: 7, groupId: 2, url: workspace.startingUrl };
  const untouched = t.mock.fn();
  chrome.windows = { getCurrent: async () => ({ id: 7 }), remove: untouched };
  chrome.tabs = {
    query: async () => [existing],
    create: async options => { created.push(options); return { id: 10 + created.length }; },
    group: async options => { groups.push(options); return 20 + groups.length; },
    update: async (id, options) => { focused.push({ id, ...options }); },
    remove: untouched, move: untouched, ungroup: untouched,
  };
  chrome.tabGroups = {
    query: async () => [{ id: 2, windowId: 7, title: workspace.name }],
    update: async (id, options) => { named.push({ id, ...options }); },
    move: untouched,
  };
  t.after(() => assert.equal(untouched.mock.callCount(), 0));
  return { created, groups, focused, named };
}

test('repeated group restores preserve saved order and use only newly created tabs', async t => {
  const { created, groups, focused, named } = mockGroupWindow(t);
  await save([workspace], []);
  const [saved] = await load();
  assert.equal(await restore(saved, 'group'), 'opened');
  assert.equal(await restore(saved, 'group'), 'opened');
  const expected = workspace.tabs.map(({ url }) => ({ url, windowId: 7, active: false }));
  assert.deepEqual(created, [...expected, ...expected]);
  assert.deepEqual(groups, [
    { tabIds: [11, 12, 13], createProperties: { windowId: 7 } },
    { tabIds: [14, 15, 16], createProperties: { windowId: 7 } },
  ]);
  assert.deepEqual(focused, [{ id: 12, active: true }, { id: 15, active: true }]);
  assert.deepEqual(named, [21, 22].map(id => ({ id, title: workspace.name, color: 'purple' })));
});

test('partial restore reports the opened count and leaves the saved workspace available', async t => {
  const { created, groups } = mockGroupWindow(t);
  await save([workspace], []);
  t.mock.method(chrome.tabs, 'create').mock.mockImplementationOnce(async () => { throw new Error('Window gone'); }, 1);
  await assert.rejects(restore(workspace, 'group'), /Opened 1 of 3 tabs. No group was created/);
  assert.equal(created.length, 1);
  assert.deepEqual(groups, []);
  assert.deepEqual(await load(), [workspace]);
});

test('grouping failure leaves new tabs open without activating or renaming an existing group', async t => {
  const { created, focused, named } = mockGroupWindow(t);
  chrome.tabs.group = async () => { throw new Error('Grouping failed'); };
  await assert.rejects(restore(workspace, 'group'), /tabs opened.*could not group/);
  assert.equal(created.length, 3);
  assert.deepEqual(focused, []);
  assert.deepEqual(named, []);
});
