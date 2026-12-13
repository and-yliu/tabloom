import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchWorkspaces } from '../services/workspaceSearch.ts';

const travel = {
  id: 'travel', name: 'Tokyo', updatedAt: 3,
  note: 'Pick an accommodation before booking.',
  tabs: [
    { title: 'Tokyo rail map', url: 'https://example.com/rail' },
    { title: 'Tokyo airfare options', url: 'https://example.com/prices' },
  ],
};
const work = {
  id: 'work', name: 'Summer plans', updatedAt: 1,
  tabs: [{ title: 'Software internship postings', url: 'https://example.com/openings?year=2026' }],
};

test('workspace search matches related terms in notes and saved tabs', () => {
  assert.deepEqual(searchWorkspaces([work, travel], 'find my hotel').map(result => result.workspace.id), ['travel']);
  assert.deepEqual(searchWorkspaces([work, travel], 'flight prices')[0].tabs, [travel.tabs[1]]);
  assert.deepEqual(searchWorkspaces([travel, work], 'software jobs')[0].tabs, work.tabs);
});

test('exact URL substrings continue to work for older workspaces', () => {
  assert.equal(searchWorkspaces([travel, work], '?year=2026')[0].workspace, work);
  assert.deepEqual(searchWorkspaces([travel, work], 'mountain equipment'), []);
});

test('search scopes distinguish workspace notes from saved tab matches', () => {
  assert.deepEqual(searchWorkspaces([work, travel], 'hotel', 'workspaces').map(result => result.workspace.id), ['travel']);
  assert.deepEqual(searchWorkspaces([work, travel], 'hotel', 'tabs'), []);
  assert.deepEqual(searchWorkspaces([travel, work], 'flight prices', 'workspaces'), []);
  assert.deepEqual(searchWorkspaces([travel, work], 'flight prices', 'tabs')[0].tabs, [travel.tabs[1]]);
});
