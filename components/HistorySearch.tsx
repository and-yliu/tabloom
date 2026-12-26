import { useEffect, useState } from 'react';
import { openExtensions, recentTabs, requestHistory, watchHistoryAccess } from '../services/recentTabs';

type HistoryResult = Awaited<ReturnType<typeof recentTabs>> | 'loading' | 'error';

export function useHistorySearch(query: string) {
  const [result, setResult] = useState<HistoryResult>('loading');
  const [completedQuery, setCompletedQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const unsubscribe = watchHistoryAccess(granted => {
      if (!granted) setResult('permission');
      refresh();
    });
    window.addEventListener('focus', refresh);
    return () => { unsubscribe(); window.removeEventListener('focus', refresh); };
  }, []);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      void recentTabs(query).then(
        value => { if (current) { setResult(value); setCompletedQuery(query); } },
        () => { if (current) setResult('error'); },
      );
    }, query ? 150 : 0);
    return () => { current = false; window.clearTimeout(timer); };
  }, [query, revision]);

  return { result, refresh, pending: Array.isArray(result) && query !== completedQuery };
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
    <p>Allow Tabloom to search Chrome history on this device. Only pages you choose to save are added to a workspace.</p>
    {status === 'denied' && <p role="status">History access is off. You can allow it here at any time.</p>}
    {status === 'failed' && <p role="alert">Chrome couldn’t request access. Reload Tabloom at chrome://extensions and try again.</p>}
    <button type="button" className="primary" disabled={status === 'asking'} onClick={allow}>Allow history access</button>
  </section>;
}

export function HistoryStatus({ result, refresh }: { result: HistoryResult; refresh: () => void }) {
  return <>
    {result === 'loading' && <p role="status">Loading history…</p>}
    {result === 'private' && <p>History is unavailable in Incognito.</p>}
    {result === 'permission' && <HistoryAccess refresh={refresh} />}
    {result === 'reload' && <section className="historyAccess">
      <h3>Reload Tabloom to search history</h3>
      <p>Chrome hasn’t loaded Tabloom’s history permission. In Chrome extensions, click Reload on the Tabloom card. Then reopen Tabloom.</p>
      <button type="button" className="primary" onClick={() => void openExtensions()}>Open Chrome extensions</button>
    </section>}
    {result === 'error' && <p role="alert">Couldn’t load history. <button type="button" onClick={refresh}>Try again</button></p>}
  </>;
}
