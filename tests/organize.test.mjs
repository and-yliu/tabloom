import assert from 'node:assert/strict';
import { test } from 'node:test';
import { organizeTabs } from '../services/organize.ts';

function tab(title, path, host = 'github.com') {
  return { title, url: `https://${host}/${path}` };
}

test('a crowded window suggests at most five coherent groups and leaves unrelated tabs out', () => {
  const subjects = ['Robot navigation', 'Piano practice', 'Garden irrigation', 'Tax filing',
    'Trail running', 'Apartment hunting', 'Portrait photography'];
  const related = subjects.flatMap((subject, index) => ['overview', 'examples', 'reference'].map((kind, member) =>
    tab(`${subject} ${kind}`, `project-${index}/${kind}`, `site-${member}.example`)));
  const unrelated = Array.from({ length: 65 }, (_, index) =>
    tab(`Unique${index} Subject${index} - GitHub`, `unrelated-${index}`));

  const tabs = [...related, ...unrelated];
  assert.equal(tabs.length, 86);
  const suggestions = organizeTabs(tabs);
  assert.equal(suggestions.length, 5);
  for (const { indices } of suggestions) {
    assert.equal(indices.length, 3);
    assert.ok(indices.every(index => index < related.length && Math.floor(index / 3) === Math.floor(indices[0] / 3)));
  }
});

test('duplicates do not turn a single page into a suggested workspace', () => {
  const repeated = tab('Robot navigation', 'navigation');
  assert.deepEqual(organizeTabs([repeated, repeated, repeated, tab('Course schedule', 'courses')]), []);
});

test('a small window can suggest a pair related across sites', () => {
  const first = tab('Robot navigation reference', 'reference', 'example.com');
  const second = tab('Robot navigation examples', 'examples', 'example.org');
  assert.deepEqual(organizeTabs([first, second]), [{ name: 'Robot Navigation', indices: [0, 1] }]);
});
