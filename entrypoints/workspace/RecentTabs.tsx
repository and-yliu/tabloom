import { useEffect, useState } from 'react';
import { openExtensions, recentTabs, requestHistory, watchHistoryAccess, type RecentTab } from '../../services/recentTabs';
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

function HistoryAccess({ refresh }: { refresh: () => void }) {
  const [status, setStatus] = useState<'idle' | 'asking' | 'denied' | 'failed'>('idle');

  async function allow() {
    setStatus('asking');
    try {
      if (await requestHistory()) refresh();
      else setStatus('denied');
    } catch {
      setStatus('failed');
    }
  }

  return <section className="historyAccess">
    <h3>Find a page you visited</h3>
    <p>Allow Tabloom to read Chrome history to search and reopen past tabs. Tabloom keeps no separate copy.</p>
    {status === 'denied' && <p role="status">History access is off. You can allow it here at any time.</p>}
    {status === 'failed' && <p role="alert">Chrome couldn’t request access. Reload Tabloom at chrome://extensions and reopen Recent.</p>}
    <button className="primary" disabled={status === 'asking'} onClick={allow}>Allow history access</button>
  </section>;
}

export default function RecentTabs() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Awaited<ReturnType<typeof recentTabs>> | 'loading' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const unsubscribe = watchHistoryAccess(refresh);
    window.addEventListener('focus', refresh);
    return () => { unsubscribe(); window.removeEventListener('focus', refresh); };
  }, []);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      void recentTabs(query).then(
        value => { if (current) setResult(value); },
        () => { if (current) setResult('error'); },
      );
    }, query ? 150 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [query, revision]);

  return <section className="desktopUtility desktopLibrary recentTabs">
    <div className="workspaceToolbar heading">
      <h2>Recent tabs</h2>
      {Array.isArray(result) && <input type="search" aria-label="Search history" placeholder="Search history"
        value={query} onChange={event => setQuery(event.currentTarget.value)} />}
    </div>
    {result === 'loading' && <p role="status">Loading history…</p>}
    {result === 'private' && <p>History is unavailable in Incognito.</p>}
    {result === 'permission' && <HistoryAccess refresh={refresh} />}
    {result === 'reload' && <section className="historyAccess">
      <h3>Reload Tabloom to use Recent</h3>
      <p>Chrome hasn’t loaded Tabloom’s history permission. In Chrome extensions, click Reload on the Tabloom card. Then reopen Tabloom and select Recent.</p>
      <button className="primary" onClick={() => void openExtensions()}>Open Chrome extensions</button>
    </section>}
    {result === 'error' && <p role="alert">Couldn’t load history. <button onClick={refresh}>Try again</button></p>}
    {Array.isArray(result) && (result.length ? <Timeline tabs={result} /> :
      <p className="muted" role="status">{query.trim() ? 'No matching pages.' : 'No recent pages in Chrome history.'}</p>)}
  </section>;
}
