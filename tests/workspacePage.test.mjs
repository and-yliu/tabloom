import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadWorkspaceView, saveWorkspaceView } from '../entrypoints/workspace/preferences.ts';

globalThis.chrome = {
  runtime: { getURL: path => 'chrome-extension://tabloom' + path },
  tabs: { create: async options => options },
};
const { openWorkspacePage, workspacePageFromHash } = await import('../services/workspaces.ts');

test('side panel links open the requested section of the local full page', async () => {
  const base = 'chrome-extension://tabloom/workspace.html';
  assert.deepEqual(await openWorkspacePage(), { url: base });
  for (const kind of ['window', 'settings', 'blocked', 'recent']) {
    const { url } = await openWorkspacePage({ kind });
    assert.equal(url, base + '#' + kind);
    assert.deepEqual(workspacePageFromHash(new URL(url).hash), { kind });
  }
  const workspace = { kind: 'workspace', id: 'notes/#1 ? %' };
  const { url } = await openWorkspacePage(workspace);
  assert.equal(url, base + '#workspace/notes%2F%231%20%3F%20%25');
  assert.deepEqual(workspacePageFromHash(new URL(url).hash), workspace);
});

test('unknown and malformed destinations fall back to Overview', () => {
  for (const hash of ['', '#', '#other', '#workspace/', '#workspace/%FF', '#settings/other']) {
    assert.deepEqual(workspacePageFromHash(hash), { kind: 'collections' });
  }
});

test('Overview sort is remembered independently of saved tab order and handles older preferences', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let stored = JSON.stringify({ tabOrder: 'domain', theme: 'dark' });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => stored,
    setItem: (_key, value) => { stored = value; },
  } });
  try {
    const old = loadWorkspaceView();
    assert.equal(old.workspaceOrder, 'updated');
    assert.equal(old.tabOrder, 'domain');
    for (const workspaceOrder of ['tabs', 'name', 'updated']) {
      saveWorkspaceView({ ...old, workspaceOrder });
      assert.deepEqual(loadWorkspaceView(), { ...old, workspaceOrder });
    }
    stored = JSON.stringify({ workspaceOrder: 'invalid' });
    assert.equal(loadWorkspaceView().workspaceOrder, 'updated');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
