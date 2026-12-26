import { useState } from 'react';
import { tabSnapshot, type LiveTab, type SavedTab } from '../services/workspaces';
import { HistoryStatus, useHistorySearch } from './HistorySearch';
import TabIcon from './TabIcon';

export function TabList<T extends SavedTab>({ tabs, selected, onToggle }: {
  tabs: T[];
  selected?: (tab: T) => boolean;
  onToggle?: (tab: T) => void;
}) {
  return <ul className="creatorTabs">{tabs.map((tab, index) => {
    const row = <>
      <TabIcon url={tab.url} label={tab.title} />
      <span className="creatorTabText"><strong>{tab.title}</strong><small>{tab.url}</small></span>
    </>;
    return <li key={index} title={tab.url}>{onToggle
      ? <label><input type="checkbox" checked={selected?.(tab)} onChange={() => onToggle(tab)} />{row}</label>
      : <div>{row}</div>}</li>;
  })}</ul>;
}

type SearchProps = { query: string; setQuery: (query: string) => void };

function SearchField({ query, setQuery, history }: SearchProps & { history?: boolean }) {
  return <input type="search" aria-label={history ? 'Search history' : 'Find tabs in this window'}
    placeholder={history ? 'Search Chrome history…' : 'Search this window…'}
    autoComplete="off" value={query} onChange={event => setQuery(event.currentTarget.value)}
    onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />;
}

type HistoryProps = {
  history: SavedTab[];
  onHistory: (tabs: SavedTab[]) => void;
};

function HistoryPicker({ query, setQuery, history, onHistory }: SearchProps & HistoryProps) {
  const { result, refresh, pending } = useHistorySearch(query);
  const [review, setReview] = useState(false);
  if (!Array.isArray(result)) return <HistoryStatus result={result} refresh={refresh} />;

  const selected = new Set(history.map(tab => tab.url));
  const reviewing = review && history.length > 0;
  const shown = reviewing ? history : result;
  return <>
    {!reviewing && <SearchField query={query} setQuery={setQuery} history />}
    {history.length > 0 && <button type="button" className="reviewHistory" onClick={() => setReview(!reviewing)}>
      {reviewing ? 'Back to history' : `Review selected pages (${history.length})`}
    </button>}
    {pending && !reviewing ? <p role="status">Searching history…</p> :
      shown.length ? <TabList tabs={shown} selected={tab => selected.has(tab.url)} onToggle={tab => {
        if (!selected.has(tab.url)) onHistory([...history, tabSnapshot(tab)]);
        else {
          if (history.length === 1) setReview(false);
          onHistory(history.filter(page => page.url !== tab.url));
        }
      }} /> : <p role="status">{query.trim() ? 'No matching pages.' : 'No recent pages in Chrome history.'}</p>}
  </>;
}

type Props = HistoryProps & {
  current: LiveTab[];
  fixed?: SavedTab[];
  selection: Map<number, string>;
  onSelection: (selection: Map<number, string>) => void;
};

export default function WorkspaceTabPicker({ current, fixed, selection, onSelection, history, onHistory }: Props) {
  const [fromHistory, setFromHistory] = useState(false);
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const selected = (tab: LiveTab) => selection.get(tab.id) === tab.url;
  const count = fixed?.length ?? current.filter(selected).length;
  const shown = current.filter(tab => !term || (tab.title + ' ' + tab.url).toLowerCase().includes(term));
  const hidden = count - shown.filter(selected).length;
  return <>
    <div className="creatorSources" role="group" aria-label="Tab source">
      <button type="button" aria-pressed={!fromHistory} onClick={() => setFromHistory(false)}>
        {fixed ? 'Selected tabs' : 'Open tabs'}{count > 0 && <span>{count}</span>}
      </button>
      <button type="button" aria-label="History" aria-pressed={fromHistory} onClick={() => setFromHistory(true)}>
        History{history.length > 0 && <span>{history.length}</span>}
      </button>
    </div>
    {fromHistory ? <HistoryPicker query={query} setQuery={setQuery} history={history} onHistory={onHistory} />
      : fixed ? <TabList tabs={fixed} /> : <>
        <SearchField query={query} setQuery={setQuery} />
        {hidden > 0 && <p>{hidden} selected outside this search.</p>}
        {selection.size > count && <p role="status">A selected tab changed or closed and was left out.</p>}
        {shown.length ? <TabList tabs={shown} selected={selected} onToggle={tab => {
          const next = new Map(selection);
          if (selected(tab)) next.delete(tab.id);
          else next.set(tab.id, tab.url);
          onSelection(next);
        }} /> : <p>{current.length ? 'No matching tabs.' : 'No web tabs in this window.'} Try History to find past pages.</p>}
      </>}
  </>;
}
