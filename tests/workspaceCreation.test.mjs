import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

globalThis.chrome = {};
const { prepareWorkspace, save, load, workspaceEmoji } = await import('../services/workspaces.ts');

const first = { title: 'First', url: 'https://example.com/first' };
const second = { title: 'Second', url: 'https://example.com/second' };
const one = { ...first, id: 10, windowId: 1, groupId: 5 };
const two = { ...second, id: 11, windowId: 1, groupId: 5 };
const other = { ...first, title: 'Other copy', id: 12, windowId: 2, groupId: -1 };
const draft = {
  name: '  Research  ',
  appearance: { icon: 'diamond', color: 'blue' },
  contents: { kind: 'blank' },
  skipDuplicates: true,
};

beforeEach(t => {
  chrome.extension = { inIncognitoContext: false };
  chrome.permissions = { contains: t.mock.fn(async access => access.permissions[0] === 'history') };
  chrome.tabs = { query: t.mock.fn(async options => options.currentWindow ? [one, two] : [one, two, other]) };
  const stored = {};
  chrome.storage = { local: {
    get: async key => ({ [key]: structuredClone(stored[key]) }),
    set: async values => { Object.assign(stored, structuredClone(values)); },
  } };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, run) => run() } });
});

test('a blank workspace can be prepared without inspecting or saving any open tabs', async () => {
  const workspace = await prepareWorkspace(draft);
  assert.equal(workspace.name, 'Research');
  assert.deepEqual(workspace.appearance, draft.appearance);
  assert.deepEqual(workspace.tabs, []);
  assert.ok(workspace.id && workspace.updatedAt > 0);
  assert.equal(chrome.tabs.query.mock.callCount(), 0);
  assert.deepEqual(await load(), []);
});

test('custom icons accept one emoji, including joined sequences, flags and text-style hearts', () => {
  for (const emoji of ['🚀', '🇨🇦', '👩🏾‍💻', '1️⃣', '❤️']) assert.equal(workspaceEmoji(` ${emoji} `), emoji);
  assert.equal(workspaceEmoji('❤'), '❤️');
  for (const input of ['', 'a', '1', '🔥🔥', '📚 notes', '👩‍']) assert.equal(workspaceEmoji(input), undefined);
});

test('emoji and shape icons keep their colors across a save and reload', async () => {
  const appearance = { color: 'amber', icon: { emoji: '👩🏾‍💻' } };
  const created = await prepareWorkspace({ ...draft, appearance });
  const original = await prepareWorkspace(draft);
  assert.equal(await save([created, original], []), null);
  const reopened = await import('../services/workspaces.ts?emoji');
  assert.deepEqual((await reopened.load()).map(item => item.appearance), [appearance, draft.appearance]);
});

test('a whitespace-only name is rejected before querying live tabs', async () => {
  const contents = { kind: 'window', tabs: [one, two] };
  await assert.rejects(prepareWorkspace({ ...draft, name: ' \t ', contents }), /name/);
  assert.equal(chrome.tabs.query.mock.callCount(), 0);
});

test('window creation uses live titles and order, excluding browser-only metadata and internal pages', async () => {
  const contents = { kind: 'window', tabs: [one, two] };
  chrome.tabs.query.mock.mockImplementation(async () => [
    { ...two, active: true, title: 'Refreshed' }, { id: 22, url: 'chrome://settings/' }, one,
  ]);
  const workspace = await prepareWorkspace({ ...draft, contents });
  assert.deepEqual(chrome.tabs.query.mock.calls[0].arguments, [{ currentWindow: true }]);
  assert.deepEqual(workspace.tabs, [{ ...second, title: 'Refreshed' }, first]);
});

test('window creation rejects added, missing, or navigated tabs even when the count matches', async () => {
  const contents = { kind: 'window', tabs: [one, two] };
  for (const latest of [[one, two, { ...other, windowId: 1 }], [one], [one, { ...two, url: first.url }]]) {
    chrome.tabs.query = async () => latest;
    await assert.rejects(prepareWorkspace({ ...draft, contents }), /changed/);
  }
});

test('chosen tabs are rechecked by ID and URL while unselected tabs stay out', async () => {
  const contents = { kind: 'selection', allWindows: false, tabs: [two] };
  chrome.tabs.query = async () => [one, { ...two, title: 'New title' }];
  const workspace = await prepareWorkspace({ ...draft, contents });
  assert.deepEqual(workspace.tabs, [{ ...second, title: 'New title' }]);
  for (const latest of [[one, { ...two, id: 25 }], [one, { ...two, url: first.url }]]) {
    chrome.tabs.query = async () => latest;
    await assert.rejects(prepareWorkspace({ ...draft, contents }), /changed/);
  }
});

test('a cross-window selection can keep copies or skip duplicate URLs in browser order', async () => {
  const contents = { kind: 'selection', allWindows: true, tabs: [other, one] };
  const distinct = await prepareWorkspace({ ...draft, contents });
  const repeated = await prepareWorkspace({ ...draft, contents, skipDuplicates: false });
  assert.deepEqual(chrome.tabs.query.mock.calls.map(call => call.arguments), [[{}], [{}]]);
  assert.deepEqual(distinct.tabs, [first]);
  assert.deepEqual(repeated.tabs, [first, { ...first, title: other.title }]);
});

test('a selected Chrome group must still have the same members', async () => {
  const contents = { kind: 'selection', allWindows: true, tabs: [one, two], groupId: 5 };
  assert.deepEqual((await prepareWorkspace({ ...draft, contents })).tabs, [first, second]);
  for (const latest of [[one, { ...two, groupId: -1 }], [one, two, { ...other, windowId: 1, groupId: 5 }]]) {
    chrome.tabs.query = async () => latest;
    await assert.rejects(prepareWorkspace({ ...draft, contents }), /changed/);
  }
});

test('organized snapshots and blank workspaces survive saving and reopening without a live query', async () => {
  const contents = { kind: 'organized', tabs: [second, { ...first, title: 'Reviewed title' }, first] };
  const organized = await prepareWorkspace({ ...draft, contents });
  const blank = await prepareWorkspace({ ...draft, name: 'Later' });
  assert.notEqual(organized.id, blank.id);
  assert.deepEqual(organized.tabs, [second, { ...first, title: 'Reviewed title' }]);
  assert.equal(await save([organized, blank], []), null);
  const reopened = await import('../services/workspaces.ts?afterCreation');
  assert.deepEqual(await reopened.load(), [organized, blank]);
  assert.equal(chrome.tabs.query.mock.callCount(), 0);
});

test('empty or unsafe sources cannot silently create a blank workspace', async () => {
  for (const contents of [
    { kind: 'selection', allWindows: false, tabs: [] },
    { kind: 'organized', tabs: [first, { title: 'Settings', url: 'chrome://settings/' }] },
  ]) {
    await assert.rejects(prepareWorkspace({ ...draft, contents }), /web tab/);
  }
});

test('history-only creation saves chosen URLs and titles without a live query or visit metadata', async () => {
  const contents = { kind: 'selection', tabs: [], allWindows: false };
  const history = [{ ...second, visitedAt: 1234 }, { ...first, visitCount: 10 }];
  const created = await prepareWorkspace({ ...draft, contents, history });
  assert.deepEqual(created.tabs, [second, first]);
  assert.equal(chrome.tabs.query.mock.callCount(), 0);
  assert.equal(await save([created], []), null);
  const [reopened] = await load();
  assert.deepEqual(reopened.tabs, [second, first]);
  assert.equal(reopened.history, undefined);
  assert.deepEqual(await prepareWorkspace({ ...draft, history }).then(item => item.tabs), []);
});

test('live and history selections share duplicate handling and still validate the live tab', async () => {
  const contents = { kind: 'selection', tabs: [one], allWindows: false };
  const history = [{ ...first, title: 'Old title' }, second];
  const mixed = { ...draft, contents, history };
  assert.deepEqual((await prepareWorkspace(mixed)).tabs, [first, second]);
  assert.deepEqual((await prepareWorkspace({ ...mixed, skipDuplicates: false })).tabs, [first, ...history]);
  chrome.tabs.query = async () => [two];
  await assert.rejects(prepareWorkspace(mixed), /changed/);
});

test('history selections cannot bypass URL, Incognito, or revoked permission checks', async () => {
  const contents = { kind: 'selection', tabs: [], allWindows: false };
  await assert.rejects(prepareWorkspace({ ...draft, contents, history: [{ url: 'chrome://settings/' }] }), /web tab/);
  const selected = { ...draft, contents, history: [second] };
  chrome.extension.inIncognitoContext = true;
  chrome.permissions.contains = () => assert.fail('No history access from private windows');
  await assert.rejects(prepareWorkspace(selected), /History access/);
  chrome.extension.inIncognitoContext = false;
  chrome.permissions.contains = async () => false;
  await assert.rejects(prepareWorkspace(selected), /History access/);
  assert.deepEqual(await load(), []);
});
