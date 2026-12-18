import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { openTabIndex, windowSections, type TabFilter } from '../../services/openTabs';
import {
  closeDuplicateTabs, focusTab, planDuplicateClose, subscribeToCurrentTabs, tabSnapshot,
  type DuplicatePlan, type LiveTab, type LiveWindow, type SavedTab, type Workspace,
} from '../../services/workspaces';
import type { LiveSelection } from '../sidepanel/LiveTabs';
import OrganizeReview from '../sidepanel/OrganizeReview';
import WorkspaceSuggestions from '../sidepanel/WorkspaceSuggestions';
import TabIcon from './TabIcon';
import SelectionBar from './SelectionBar';

type Props = {
  current: LiveWindow;
  workspaces: Workspace[];
  disabled: boolean;
  create: boolean;
  emptyForm: ReactNode;
  onSave: (selection: LiveSelection, allWindows: boolean) => Promise<boolean>;
  onSaveGroup: (tabs: SavedTab[], name: string, id: string) => Promise<boolean>;
  onAccept: (tab: SavedTab, workspace: Workspace) => void;
  onMessage: (message: string) => void;
  run: (action: () => Promise<void>) => Promise<boolean>;
};

export default function OpenTabs({ current, workspaces, disabled, create, emptyForm, onSave, onSaveGroup, onAccept, onMessage, run }: Props) {
  const [wide, setWide] = useState(false);
  const [all, setAll] = useState<LiveWindow>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TabFilter>('All');
  const [groupId, setGroupId] = useState<number>();
  const [selection, setSelection] = useState(() => new Map((create ? current.tabs : []).map(tab => [tab.id, tab.url])));
  const [review, setReview] = useState<SavedTab[]>();
  const [plan, setPlan] = useState<DuplicatePlan>();

  useEffect(() => {
    if (wide) return subscribeToCurrentTabs(setAll, error => onMessage(String(error)), true);
  }, [wide, onMessage]);

  const source = wide && all ? all : current;
  const tabs = source.tabs;
  const { filters, locations } = useMemo(() => openTabIndex(tabs, workspaces), [tabs, workspaces]);
  const term = query.trim().toLowerCase();
  const shown = filters[filter].filter(tab => tab.title.toLowerCase().includes(term) || tab.url.toLowerCase().includes(term));
  const selected = tabs.filter(tab => selection.get(tab.id) === tab.url);
  const group = source.groups.find(item => item.id === groupId);
  const sections = windowSections(tabs, current.tabs[0]?.windowId);
  const visible = new Set(shown.map(tab => tab.id));
  const hiddenCount = selected.filter(tab => !visible.has(tab.id)).length;

  function select(items: LiveTab[], checked: boolean, replace = false) {
    if (items.length) onMessage('');
    setGroupId(undefined);
    const next = replace ? new Map<number, string>() : new Map(selection);
    for (const tab of items) {
      if (checked) next.set(tab.id, tab.url);
      else next.delete(tab.id);
    }
    setSelection(next);
  }

  function switchScope(next: boolean) {
    if (next === wide) return;
    if (!next) select(current.tabs.filter(tab => selection.get(tab.id) === tab.url), true, true);
    setAll(undefined);
    setWide(next);
  }

  function reviewCopies() {
    void run(async () => {
      const next = await planDuplicateClose(wide);
      if (!next) return onMessage('No extra copies to close. Active and pinned tabs stay open.');
      if (next.tabs.some(item => !shown.some(tab => tab.id === item.id && tab.url === item.url))) {
        throw new Error('The tabs changed. Review duplicates again.');
      }
      setPlan(next);
    });
  }

  if (review) return <section className="desktopUtility openTabs">
    <div className="workspaceToolbar heading"><h2>Auto-organize</h2>
      <button disabled={disabled} onClick={() => setReview(undefined)}>Back to tabs</button></div>
    <OrganizeReview tabs={review} workspaces={workspaces} busy={disabled} onSave={onSaveGroup} onCancel={() => setReview(undefined)} />
  </section>;

  if (plan) return <section className="desktopUtility openTabs">
    <div className="workspaceToolbar heading"><h2>Review duplicates</h2>
      <button disabled={disabled} onClick={() => setPlan(undefined)}>Cancel</button></div>
    <div className="duplicateReview">
      <h3>Close {plan.tabs.length} extra {plan.tabs.length === 1 ? 'copy' : 'copies'}?</h3>
      <p>Only the tabs below will close. Unsaved changes may be lost. Active and pinned tabs stay open.</p>
      <ul>{plan.tabs.map(copy => {
        const tab = tabs.find(tab => tab.id === copy.id && tab.url === copy.url);
        return <li key={copy.id}><strong>{tab?.title ?? 'Tab changed'}</strong>
          <small>{sections.find(section => section.id === tab?.windowId)?.name} · {copy.url}</small></li>;
      })}</ul>
      <button className="destructive" disabled={disabled} onClick={() => void run(async () => {
        await closeDuplicateTabs(plan);
        setPlan(undefined);
        onMessage('Duplicate copies closed.');
      })}>Confirm close</button>
    </div>
  </section>;

  return <section className="desktopUtility openTabs">
    <div className="workspaceToolbar heading">
      <h2>Open tabs</h2>
      <div className="viewMode" role="group" aria-label="Window scope">
        <button aria-pressed={!wide} onClick={() => switchScope(false)}>This window</button>
        <button aria-pressed={wide} onClick={() => switchScope(true)}>All windows</button>
      </div>
      <button disabled={disabled || !shown.length} title="Review suggested workspaces for visible tabs"
        onClick={() => setReview(shown.map(tabSnapshot))}>Auto-organize</button>
    </div>
    <div className="openTools">
      <input type="search" aria-label="Search open tabs" placeholder="Search titles or sites…" value={query} onChange={e => setQuery(e.currentTarget.value)} />
      <div className="openFilters">{(Object.keys(filters) as TabFilter[]).map(key =>
        <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{key} {filters[key].length}</button>)}</div>
    </div>
    <div className="openCommands">
      <button disabled={disabled || !shown.length} onClick={() => select(shown, true)}>Select shown</button>
      {!!source.groups.length && <select disabled={disabled} aria-label="Select Chrome group" value={groupId ?? ''} onChange={e => {
        const id = Number(e.currentTarget.value);
        select(tabs.filter(tab => tab.groupId === id), true, true);
        setGroupId(id);
      }}>
        <option disabled value="">Select Chrome group</option>
        {source.groups.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>}
      {filter === 'Duplicates' && <button disabled={disabled || !shown.length} onClick={() => {
        if (term) setQuery('');
        else reviewCopies();
      }}>{term ? 'Show all duplicates' : 'Review duplicates'}</button>}
      <span className="muted">{shown.length} {shown.length === 1 ? 'tab' : 'tabs'} shown</span>
    </div>
    <div className="openList">
      {!shown.length && <p role="status" className="muted">{wide && !all ? 'Loading tabs…' : !tabs.length ? 'No web tabs open.' :
        term ? 'No matching tabs.' : filter === 'Duplicates' ? 'No duplicate URLs.' : 'All open tabs are saved.'}</p>}
      {create && !wide && !tabs.length && emptyForm}
      {sections.map(section => {
        const rows = section.tabs.filter(tab => visible.has(tab.id));
        return rows.length > 0 && <div key={section.id}>
          {wide && <h3>{section.name} · {rows.length}</h3>}
          <ul>{rows.map(tab => {
            const saved = locations.get(tab.url)?.map(workspace => workspace.name).join(', ');
            return <li key={tab.id}>
              <input type="checkbox" disabled={disabled} aria-label={`Select ${tab.title}`} checked={selection.get(tab.id) === tab.url}
                onChange={e => select([tab], e.currentTarget.checked)} />
              <TabIcon url={tab.url} label={tab.title} />
              <button className="openTitle" title={tab.url} onClick={() => void run(() => focusTab(tab))}>
                <strong>{tab.title}</strong><small>{tab.url}</small>
              </button>
              <span className={saved ? 'savedIn' : 'muted'} title={saved}>{saved ? `✓ ${saved}` : 'Unsaved'}</span>
            </li>;
          })}</ul>
        </div>;
      })}
      <WorkspaceSuggestions tabs={shown} workspaces={workspaces} busy={disabled} onAccept={onAccept} />
    </div>
    {!!selected.length && <SelectionBar key={groupId ?? 'manual'} tabs={selected} group={group} hiddenCount={hiddenCount}
      workspaces={workspaces} disabled={disabled} autoFocus={create}
      onClear={() => select([], false, true)} onSave={selection => onSave(selection, wide)} />}
  </section>;
}
