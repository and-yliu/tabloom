import type { SavedTab, Workspace } from './workspaces';

const stopWords = new Set('a all about am and at can did find for from i in is it me my of on open or please show that the this to was were where with'.split(' '));

const concepts = [
  ['job', 'career', 'hiring', 'recruitment', 'vacancy', 'employment', 'internship'],
  ['application', 'apply', 'applying', 'applicant'],
  ['trip', 'travel', 'vacation', 'holiday', 'itinerary'],
  ['hotel', 'lodging', 'accommodation', 'hostel'],
  ['flight', 'airfare', 'airline', 'plane'],
  ['study', 'studying', 'learn', 'learning', 'practice'],
  ['class', 'course', 'lecture', 'lesson'],
  ['assignment', 'homework', 'coursework'],
  ['recipe', 'cooking', 'cook', 'meal'],
  ['article', 'story', 'post'],
  ['documentation', 'docs', 'manual', 'reference', 'guide'],
  ['programming', 'coding', 'development'],
  ['bug', 'error', 'failure', 'debug', 'debugging', 'troubleshooting'],
  ['money', 'finance', 'financial', 'budget'],
  ['bike', 'bicycle', 'cycling'],
  ['housing', 'apartment', 'rental', 'rent'],
];

const aliases = new Map(concepts.flatMap(words => words.map(word => [word, words[0]] as const)));

function tokens(text: string) {
  return (text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => !stopWords.has(word))
    .map(word => word.length > 4 && word.endsWith('s') && !word.endsWith('ss') && !aliases.has(word) ? word.slice(0, -1) : word);
}

function matchScore(query: string, terms: string[], text: string) {
  const normalized = text.toLowerCase();
  if (normalized.includes(query)) return 10 + terms.length;
  if (!terms.length) return 0;

  const words = new Set(tokens(text));
  const meanings = new Set([...words].map(word => aliases.get(word) ?? word));
  let score = 0;
  for (const term of terms) {
    if (words.has(term)) score += 2;
    else if (meanings.has(aliases.get(term) ?? term)) score += 1;
  }
  return score >= Math.max(1, terms.length * 0.6) ? score : 0;
}

export function searchWorkspaces(workspaces: Workspace[], query: string, scope: 'all' | 'workspaces' | 'tabs' = 'all'): { workspace: Workspace; tabs: SavedTab[] }[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return workspaces.map(workspace => ({ workspace, tabs: workspace.tabs }));

  const terms = [...new Set(tokens(normalized))];
  return workspaces.flatMap(workspace => {
    const contextScore = scope === 'tabs' ? 0 : matchScore(normalized, terms, `${workspace.name} ${workspace.note ?? ''}`);
    const matchedTabs = scope === 'workspaces' ? [] : workspace.tabs.flatMap(tab => {
      const score = matchScore(normalized, terms, `${tab.title} ${tab.url}`);
      return score ? [{ tab, score }] : [];
    });
    const score = Math.max(contextScore, ...matchedTabs.map(match => match.score));
    if (!score) return [];
    return [{ workspace, tabs: contextScore ? workspace.tabs : matchedTabs.map(match => match.tab), score }];
  }).sort((a, b) => b.score - a.score || b.workspace.updatedAt - a.workspace.updatedAt);
}
