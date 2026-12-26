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
  const {
    items, liveWindow, ready, busy, message, setMessage, run, saveWindow, resumeWorkspace, startCreation, creator,
  } = useWorkspaces();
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

  async function createWorkspace(kind: 'blank' | 'window') {
    if (await startCreation({ kind })) setQuery('');
  }

  return <main>
    <header>
      <h1><span className="logo" aria-hidden="true">✳</span>Tabloom</h1>
      <button className="pageLink" disabled={busy} onClick={() => openPage()}>
        Open full page <NavigationIcon name="external" />
      </button>
    </header>

    <WindowSave count={liveWindow.tabs.length} workspaces={items} disabled={!ready || busy}
      onManage={() => openPage({ kind: 'window' })}
      onCreate={() => void createWorkspace('window')}
      onAdd={async id => { if (await saveWindow(id)) setQuery(''); }} />

    <section className="library" aria-labelledby="library-title">
      <div className="libraryHeading">
        <h2 id="library-title">Workspaces {ready && <span>{results.length}</span>}</h2>
        <button type="button" className="pageLink" aria-haspopup="dialog" disabled={!ready || busy}
          onClick={() => void createWorkspace('blank')}>
          <NavigationIcon name="add" /> New workspace
        </button>
      </div>
      {items.length > 0 && <label className="search">
        <NavigationIcon name="search" />
        <input type="search" aria-label="Search workspaces and tabs" placeholder="Search workspaces and tabs…"
          value={query} onChange={event => setQuery(event.currentTarget.value)} />
      </label>}
      {!ready ? <p className="empty">Loading workspaces…</p> :
        !items.length ? <div className="empty">
          <NavigationIcon name="overview" />
          <strong>No workspaces yet</strong>
          <p>{liveWindow.tabs.length ? 'Start empty, choose tabs, or save this window.' : 'Create a workspace now and add tabs later.'}</p>
        </div> :
        !results.length ? <p className="empty" role="status">No matching workspaces or tabs.</p> :
        results.map(({ workspace, tabs }) => <WorkspaceRow key={`${workspace.id}-${searching}`}
          workspace={workspace} tabs={tabs} initiallyOpen={searching} busy={busy}
          onRestore={resumeWorkspace}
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
      <p>Saved locally. Resume keeps existing tabs open.</p>
    </footer>
    {creator}
  </main>;
}
