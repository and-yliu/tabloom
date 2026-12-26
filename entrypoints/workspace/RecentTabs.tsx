import { useState } from 'react';
import { HistoryStatus, useHistorySearch } from '../../components/HistorySearch';
import type { RecentTab } from '../../services/recentTabs';
import TabIcon from '../../components/TabIcon';

const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'long' });

function Timeline({ tabs }: { tabs: RecentTab[] }) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const days = new Map<string, RecentTab[]>();
  for (const tab of tabs) {
    const day = date.format(tab.visitedAt);
    if (!days.has(day)) days.set(day, []);
    days.get(day)?.push(tab);
  }
  return [...days].map(([day, entries]) => <section key={day}>
    <h3>{day === date.format(today) ? 'Today' : day === date.format(yesterday) ? 'Yesterday' : day}</h3>
    <ul>{entries.map(({ url, title, visitedAt }) => <li key={url}>
      <a className="libraryRow" href={url} target="_blank" rel="noreferrer" title={url}>
        <TabIcon url={url} label={title} />
        <span><strong>{title}</strong><small>{url}</small></span>
        <time dateTime={new Date(visitedAt).toISOString()}>{time.format(visitedAt)}</time>
      </a>
    </li>)}</ul>
  </section>);
}

export default function RecentTabs() {
  const [query, setQuery] = useState('');
  const { result, refresh } = useHistorySearch(query);

  return <section className="desktopUtility desktopLibrary recentTabs">
    <div className="workspaceToolbar heading">
      <h2>Recent tabs</h2>
      {Array.isArray(result) && <input type="search" aria-label="Search history" placeholder="Search history"
        value={query} onChange={event => setQuery(event.currentTarget.value)} />}
    </div>
    <HistoryStatus result={result} refresh={refresh} />
    {Array.isArray(result) && (result.length ? <Timeline tabs={result} /> :
      <p className="muted" role="status">{query.trim() ? 'No matching pages.' : 'No recent pages in Chrome history.'}</p>)}
  </section>;
}
