import { useEffect, useState } from 'react';
import { loadBlocklist, normalizeHostname, saveBlocklist, subscribeToBlocklist, type BlockedSite } from '../../services/blocklist';

export default function Blocklist() {
  const [sites, setSites] = useState<BlockedSite[]>([]);
  const [value, setValue] = useState('');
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

  return <details className="blocklist">
    <summary>Blocked websites <span className="muted">{sites.length}</span></summary>
    <p className="muted">Block a domain and all of its subdomains on this device.</p>
    <form onSubmit={event => {
      event.preventDefault();
      if (!ready || busy) return;
      try {
        const hostname = normalizeHostname(value);
        if (sites.some(site => site.hostname === hostname)) throw new Error(`${hostname} is already blocked.`);
        void commit([...sites, { hostname }]).then(saved => {
          if (saved) { setValue(''); setMessage(`${hostname} is now blocked.`); }
        });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    }}>
      <input aria-label="Website to block" placeholder="example.com" value={value} onChange={event => setValue(event.currentTarget.value)} />
      <button className="primary" disabled={!ready || busy || !value.trim()}>Block</button>
    </form>
    {sites.length > 0 && <ul>{sites.map(site => <li key={site.hostname}>
      <span>{site.hostname}</span>
      <button type="button" disabled={busy} onClick={() => void commit(sites.filter(item => item !== site))}>Allow</button>
    </li>)}</ul>}
    <p className="muted" role="status">{message}</p>
  </details>;
}
