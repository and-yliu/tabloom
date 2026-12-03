import type { SavedTab, Workspace } from './workspaces';

const stopWords = new Set('about and are for from how into new official page search that the this use using what where with www your'.split(' '));

function host(tab: SavedTab) {
  try {
    return new URL(tab.url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function terms(tab: SavedTab) {
  const site = host(tab).split('.')[0];
  const title = tab.title === tab.url ? '' : tab.title
    .replace(/(?:\s+[-–—|·]\s+)([^-–—|·]+)$/, (suffix, label: string) =>
      site.length > 2 && label.toLowerCase().includes(site) ? '' : suffix);
  return new Set((title.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(word => !stopWords.has(word)));
}

function features(tabs: SavedTab[]) {
  const vectors = tabs.map(terms);
  const documentFrequency = new Map<string, number>();
  for (const vector of vectors) {
    for (const term of vector) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  return vectors.map(vector => new Map([...vector].map(term => [
    term, 1 + Math.log((tabs.length + 1) / ((documentFrequency.get(term) ?? 0) + 1)),
  ])));
}

function cosine(a: Map<string, number>, b: Map<string, number>) {
  const norm = (vector: Map<string, number>) => Math.hypot(...vector.values());
  const scale = norm(a) * norm(b);
  if (!scale) return 0;
  let dot = 0;
  for (const [term, weight] of a) dot += weight * (b.get(term) ?? 0);
  return dot / scale;
}

function similarity(a: SavedTab, b: SavedTab, titleScore: number) {
  const sameHost = !!host(a) && host(a) === host(b);
  return Math.max(titleScore, sameHost ? 0.55 : 0);
}

function groupName(tabs: SavedTab[]) {
  const counts = new Map<string, number>();
  for (const tab of tabs) {
    for (const term of terms(tab)) counts.set(term, (counts.get(term) ?? 0) + 1);
  }

  const repeated = [...counts].filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1]).slice(0, 2).map(([term]) => term);
  if (repeated.length) return repeated.map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  return host(tabs[0]) || 'Web tabs';
}

export function organizeTabs(tabs: SavedTab[]) {
  const seen = new Set<string>();
  const unique = tabs.flatMap((tab, index) => {
    if (seen.has(tab.url)) return [];
    seen.add(tab.url);
    return [{ tab, index }];
  });
  const vectors = features(unique.map(({ tab }) => tab));
  const clusters: { members: number[]; totalScore: number }[] = [];

  for (const [position, { tab }] of unique.entries()) {
    let bestCluster: (typeof clusters)[number] | undefined;
    let bestScore = 0.46;
    for (const cluster of clusters) {
      const score = cluster.members.reduce((sum, member) => {
        const overlap = cosine(vectors[position], vectors[member]);
        const sameHost = host(tab) === host(unique[member].tab);
        return sum + overlap + (sameHost ? overlap * 0.15 : 0);
      }, 0) / cluster.members.length;
      if (score > bestScore) {
        bestScore = score;
        bestCluster = cluster;
      }
    }
    if (bestCluster) {
      bestCluster.totalScore += bestScore * bestCluster.members.length;
      bestCluster.members.push(position);
    } else {
      clusters.push({ members: [position], totalScore: 0 });
    }
  }

  const minimum = unique.length >= 20 ? 3 : 2;
  return clusters.filter(cluster => cluster.members.length >= minimum)
    .map(({ members, totalScore }) => ({
      score: totalScore / (members.length * (members.length - 1) / 2),
      indices: members.map(member => unique[member].index),
    }))
    .sort((a, b) => b.score - a.score || b.indices.length - a.indices.length)
    .slice(0, 5)
    .map(({ indices }) => ({ name: groupName(indices.map(index => tabs[index])), indices }));
}

export function matchingWorkspace(tab: SavedTab, workspaces: Workspace[]) {
  if (savedLocations(tab, workspaces).length) return undefined;

  const knownTabs = workspaces.flatMap(workspace => workspace.tabs);
  const [candidate, ...vectors] = features([tab, ...knownTabs]);
  let index = 0;
  const ranked = workspaces.map(workspace => {
    let score = 0;
    for (const known of workspace.tabs) {
      score = Math.max(score, similarity(tab, known, cosine(candidate, vectors[index])));
      index++;
    }
    return { workspace, score };
  }).sort((a, b) => b.score - a.score);

  const [best, runnerUp] = ranked;
  if (best && best.score >= 0.55 && best.score - (runnerUp?.score ?? 0) >= 0.1) return best.workspace;
}

export function savedLocations(tab: SavedTab, workspaces: Workspace[]) {
  return workspaces.filter(workspace => workspace.tabs.some(saved => saved.url === tab.url));
}

export function summarizeSession(tabs: SavedTab[]) {
  if (!tabs.length) return '';

  const groups = organizeTabs(tabs).sort((a, b) => b.indices.length - a.indices.length);
  const topics = [...new Set(groups.filter(group => group.indices.length > 1).map(group => group.name))].slice(0, 2);
  const pages = [...new Set(tabs.map(tab => tab.title === tab.url ? host(tab) : tab.title))]
    .filter(Boolean).slice(0, topics.length ? 1 : 2);
  const examples = pages.map(title => title.length > 68 ? title.slice(0, 67) + '…' : title).join(' · ');
  return [topics.length && `Topics: ${topics.join(', ')}.`, examples && `Saved pages: ${examples}`]
    .filter(Boolean).join(' ');
}
