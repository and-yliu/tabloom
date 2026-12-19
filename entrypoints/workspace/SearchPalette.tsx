import { useMemo, useState, type KeyboardEvent, type Ref } from 'react';
import { safeUrl, type LiveTab, type Workspace } from '../../services/workspaces';
import { searchWorkspaces } from '../../services/workspaceSearch';
import NavigationIcon from '../../components/NavigationIcon';

const scopes = [
  { id: 'all', label: 'All' },
  { id: 'workspaces', label: 'Workspaces' },
  { id: 'tabs', label: 'Saved tabs' },
  { id: 'open', label: 'Open tabs' },
  { id: 'actions', label: 'Actions' },
] as const;

type Scope = (typeof scopes)[number]['id'];
type Command = { label: string; icon: string; run: () => void; disabled?: boolean };

function navigateResults(event: KeyboardEvent<HTMLDialogElement>, searching: boolean) {
  if (event.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
  const input = event.currentTarget.querySelector<HTMLInputElement>('input[type="search"]');
  const results = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('.paletteResults :is(button:not(:disabled), a)'));
  if (!results.length) return;
  const index = results.findIndex(result => result === event.target);
  if (event.key === 'Enter') {
    const result = results[index] ?? (event.target === input && searching ? results[0] : undefined);
    if (!result) return;
    event.preventDefault();
    result.click();
    return;
  }
  if (event.target !== input && index < 0) return;
  event.preventDefault();
  if (event.key === 'ArrowDown') results[(index + 1) % results.length].focus();
  else if (index === 0) input?.focus();
  else results[index < 0 ? results.length - 1 : index - 1].focus();
}

export default function SearchPalette({ dialog, workspaces, tabs, commands, query, ready, onQuery, onWorkspace, onTab }: {
  dialog: Ref<HTMLDialogElement>;
  workspaces: Workspace[];
  tabs: LiveTab[];
  commands: Command[];
  query: string;
  ready: boolean;
  onQuery: (query: string) => void;
  onWorkspace: (workspace: Workspace) => void;
  onTab: (tab: LiveTab) => void;
}) {
  const [scope, setScope] = useState<Scope>('all');
  const term = query.trim().toLowerCase();
  const terms = term.split(/\s+/);
  const contextMatches = useMemo(() => scope === 'all' || scope === 'workspaces'
    ? searchWorkspaces(workspaces, query, 'workspaces') : [], [workspaces, query, scope]);
  const savedMatches = useMemo(() => scope === 'tabs' || (scope === 'all' && term)
    ? searchWorkspaces(workspaces, query, 'tabs').flatMap(({ workspace, tabs }) =>
      tabs.filter(tab => safeUrl(tab.url)).map(tab => ({ workspace, tab }))) : [], [workspaces, query, scope, term]);
  const openMatches = scope === 'open' || (scope === 'all' && term) ? tabs.filter(tab => {
    const label = `${tab.title} ${tab.url}`.toLowerCase();
    return terms.every(word => label.includes(word));
  }) : [];
  const actions = scope === 'all' || scope === 'actions'
    ? commands.filter(command => terms.every(word => command.label.toLowerCase().includes(word))) : [];

  return <dialog ref={dialog} className="searchPalette" aria-label="Search Tabloom"
    onClose={event => {
      if (event.currentTarget.open) return;
      setScope('all');
      onQuery('');
    }} onKeyDown={event => navigateResults(event, !!term)}>
    <div className="paletteSearchField">
      <NavigationIcon name="search" />
      <input type="search" aria-label="Search workspaces and tabs" autoFocus
        placeholder="Search workspaces, tabs, or notes…" value={query} onChange={event => onQuery(event.target.value)} />
      <button type="button" aria-label="Close search" onClick={event => event.currentTarget.closest('dialog')?.close()}>Esc</button>
    </div>
    <div className="paletteScopes" role="group" aria-label="Search scope">
      {scopes.map(({ id, label }) => <button key={id} type="button" aria-pressed={scope === id}
        onClick={event => {
          setScope(id);
          event.currentTarget.closest('dialog')?.querySelector<HTMLInputElement>('input')?.focus();
        }}>{label}</button>)}
    </div>
    <div className="paletteResults">
      {contextMatches.length > 0 && <div><h2>Workspaces</h2>
        {contextMatches.map(({ workspace }) => <button key={workspace.id} type="button" onClick={event => {
          event.currentTarget.closest('dialog')?.close();
          onWorkspace(workspace);
        }}>{workspace.name}</button>)}
      </div>}
      {savedMatches.length > 0 && <div><h2>Saved tabs</h2>
        {savedMatches.map(({ workspace, tab }, index) => <a key={index} href={tab.url} target="_blank" rel="noreferrer"
          onClick={event => event.currentTarget.closest('dialog')?.close()}>
          <span>{tab.title}</span><small>{workspace.name} · {tab.url}</small>
        </a>)}
      </div>}
      {openMatches.length > 0 && <div><h2>Open tabs</h2>
        {openMatches.map(tab => <button key={tab.id} type="button" onClick={event => {
          event.currentTarget.closest('dialog')?.close();
          onTab(tab);
        }}><span>{tab.title}</span><small>{tab.url}</small></button>)}
      </div>}
      {actions.length > 0 && <div className="paletteCommands"><h2>Quick actions</h2>
        {actions.map(command => <button key={command.label} type="button" disabled={command.disabled} onClick={event => {
          event.currentTarget.closest('dialog')?.close();
          command.run();
        }}><span aria-hidden="true">{command.icon}</span>{command.label}</button>)}
      </div>}
      {!contextMatches.length && !savedMatches.length && !openMatches.length && !actions.length &&
        <p className="paletteEmpty muted" role="status">{ready ? 'No matches in this view.' : 'Loading…'}</p>}
    </div>
    <div className="paletteHelp"><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span></div>
  </dialog>;
}
