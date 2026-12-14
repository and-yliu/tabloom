import NavigationIcon from '../workspace/NavigationIcon';
import { useEffect, useState } from 'react';
import { expiryFromDuration, expiryFromLocalDateTime, loadBlocklist, normalizeHostname, saveBlocklist, subscribeToBlocklist, type BlockDuration, type BlockedSite } from '../../services/blocklist';

type ExpiryChoice = BlockDuration | 'custom';

function localDateTimeValue(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export default function Blocklist({ standalone = false }: { standalone?: boolean }) {
  const [sites, setSites] = useState<BlockedSite[]>([]);
  const [value, setValue] = useState('');
  const [duration, setDuration] = useState<ExpiryChoice>('day');
  const [customExpiry, setCustomExpiry] = useState(() => localDateTimeValue(new Date(Date.now() + 60 * 60 * 1000)));
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    let storageChanged = false;
    const unsubscribe = subscribeToBlocklist(next => {
      storageChanged = true;
      setSites(next);
      setReady(true);
    });
    void loadBlocklist().then(next => {
      if (active && !storageChanged) setSites(next);
      if (active) setReady(true);
    }, error => active && setMessage(String(error)));
    return () => { active = false; unsubscribe(); };
  }, []);

  async function commit(next: BlockedSite[]) {
    setBusy(true);
    setMessage('');
    try {
      const latest = await saveBlocklist(next, sites);
      if (latest) {
        setSites(latest);
        throw new Error('The blocklist changed in another panel. Review it and try again.');
      }
      setSites(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      setBusy(false);
    }
    return true;
  }

  const content = <>
    <div className="blockEditor">
      {standalone && <h3>Block a website</h3>}
      <p className="muted">Block a domain and all of its subdomains on this device.</p>
      <form onSubmit={event => {
        event.preventDefault();
        if (!ready || busy) return;
        try {
          const hostname = normalizeHostname(value);
          if (sites.some(site => site.hostname === hostname)) throw new Error(`${hostname} is already blocked.`);
          const expiresAt = duration === 'custom'
            ? expiryFromLocalDateTime(customExpiry)
            : expiryFromDuration(duration);
          void commit([...sites, { hostname, ...(expiresAt ? { expiresAt } : {}) }]).then(saved => {
            if (saved) { setValue(''); setMessage(`${hostname} is now blocked.`); }
          });
        } catch (error) {
          setMessage(error instanceof Error ? error.message : String(error));
        }
      }}>
        <label>{standalone && 'Website'}
          <input aria-label="Website to block" placeholder="example.com" value={value} onChange={event => setValue(event.currentTarget.value)} />
        </label>
        <label className="blockDuration">{standalone && 'Duration'}
          <select aria-label="Block duration" value={duration} onChange={event => setDuration(event.currentTarget.value as ExpiryChoice)}>
            <option value="hour">For 1 hour</option>
            <option value="today">Rest of today</option>
            <option value="day">For 1 day</option>
            <option value="week">For 1 week</option>
            <option value="custom">Custom date &amp; time…</option>
            <option value="never">Until I allow it</option>
          </select>
        </label>
        {duration === 'custom' && <label>{standalone && 'Block until'}<input
            type="datetime-local"
            aria-label="Block until"
            min={localDateTimeValue(new Date())}
            value={customExpiry}
            onChange={event => setCustomExpiry(event.currentTarget.value)}
            required
        /></label>}
        <button className="primary" disabled={!ready || busy || !value.trim()}>Block</button>
      </form>
      <p className="muted" role="status">{message}</p>
    </div>
    {standalone && ready && <h3 className="blockCount">Active blocks <span>{sites.length}</span></h3>}
    {standalone && ready && !sites.length && <div className="noBlocks">
      <NavigationIcon name="blocked" />
      <strong>No websites blocked</strong>
      <p>Enter a domain above to start blocking it.</p>
    </div>}
    {sites.length > 0 && <ul>{sites.map(site => <li key={site.hostname}>
      {standalone && <NavigationIcon name="blocked" />}
      <span><strong>{site.hostname}</strong><small>{site.expiresAt
        ? `Blocked until ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(site.expiresAt)}`
        : 'Blocked until you allow it'}</small></span>
      <button type="button" aria-label={`Allow ${site.hostname}`} disabled={busy} onClick={() => void commit(sites.filter(item => item !== site))}>Allow</button>
    </li>)}</ul>}
  </>;
  return standalone ? <div className="blocklist">{content}</div> : <details className="blocklist">
    <summary>Blocked websites <span className="muted">{sites.length}</span></summary>
    {content}
  </details>;
}
