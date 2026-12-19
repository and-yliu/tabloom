import { useMemo, useState } from 'react';
import { useWorkspaces } from '../../components/useWorkspaces';
import { loadBreakMinutes, subscribeToBreakMinutes } from '../../services/break';
import { searchWorkspaces } from '../../services/workspaceSearch';
import { openWorkspacePage, type WorkspacePage } from '../../services/workspaces';
import NavigationIcon from '../../components/NavigationIcon';
import BreakButton from '../../components/BreakButton';
import { useBreakValue } from '../../components/useBreakValue';
import WindowSave from './WindowSave';
import WorkspaceRow from './WorkspaceRow';

export default function App() {
  const { items, liveWindow, ready, busy, message, setMessage, run, saveWindow, resumeWorkspace } = useWorkspaces();
  const minutes = useBreakValue(loadBreakMinutes, subscribeToBreakMinutes, setMessage);
  const [query, setQuery] = useState('');
  const searching = !!query.trim();
  const results = useMemo(() => {
    const matches = searchWorkspaces(items, query);
    return query.trim() ? matches : matches.sort((a, b) => b.workspace.updatedAt - a.workspace.updatedAt);
  }, [items, query]);

  function openPage(page?: WorkspacePage) {
    void run(async () => { await openWorkspacePage(page); });
  }

  return <main>
    <header>
      <h1><span className="logo" aria-hidden="true">✳</span>Tabloom</h1>
      <button className="pageLink" disabled={busy} onClick={() => openPage()}>
        Open full page <NavigationIcon name="external" />
      </button>
    </header>

    <WindowSave count={liveWindow.tabs.length} workspaces={items} disabled={!ready || busy}
      onManage={() => openPage({ kind: 'window' })} onSave={async (name, id) => {
        const saved = await saveWindow(name, id);
        if (saved) setQuery('');
        return saved;
      }} />

    <section className="library" aria-labelledby="library-title">
      <h2 id="library-title">Workspaces {ready && <span>{results.length}</span>}</h2>
      {items.length > 0 && <label className="search">
        <NavigationIcon name="search" />
        <input type="search" aria-label="Search workspaces and tabs" placeholder="Search workspaces and tabs…"
          value={query} onChange={event => setQuery(event.currentTarget.value)} />
      </label>}
      {!ready ? <p className="empty">Loading workspaces…</p> :
        !items.length ? <div className="empty">
          <NavigationIcon name="overview" />
          <strong>No saved workspaces yet</strong>
          <p>{liveWindow.tabs.length ? 'Save this window to pick up where you left off.' : 'Open a web page in this window to save it here.'}</p>
        </div> :
        !results.length ? <p className="empty" role="status">No matching workspaces or tabs.</p> :
        results.map(({ workspace, tabs }) => <WorkspaceRow key={`${workspace.id}-${searching}`}
          workspace={workspace} tabs={tabs} initiallyOpen={searching} busy={busy}
          onResume={() => resumeWorkspace(workspace)}
          onManage={() => openPage({ kind: 'workspace', id: workspace.id })} />)}
    </section>

    <footer>
      <div className="notice" role="status">
        {message && <><span>{message}</span>
          <button aria-label="Dismiss notification" onClick={() => setMessage('')}>×</button></>}
      </div>
      <div className="footerActions">
        <BreakButton minutes={minutes} onError={setMessage} />
        <button className="settings" aria-label="Open settings" title="Break settings and appearance"
          disabled={busy} onClick={() => openPage({ kind: 'settings' })}><NavigationIcon name="settings" /></button>
      </div>
      <p>Saved locally. Resume opens a new window.</p>
    </footer>
  </main>;
}
