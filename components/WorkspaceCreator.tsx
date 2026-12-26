import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  uniqueTabs, type LiveTab, type LiveWindow, type SavedTab, type Workspace, type WorkspaceAppearance,
  type WorkspaceContents, type WorkspaceDraft,
} from '../services/workspaces';
import { colors, WorkspaceIcon } from './WorkspaceMarker';
import NavigationIcon from './NavigationIcon';
import { watchHistoryAccess } from '../services/recentTabs';
import WorkspaceTabPicker, { TabList } from './WorkspaceTabPicker';
import EmojiPicker from './EmojiPicker';
import './workspaceCreator.css';

type CreationSource =
  | { kind: 'blank' | 'window' }
  | { kind: 'selection'; name: string; tabs: LiveTab[]; allWindows: boolean; groupId?: number; skipDuplicates: boolean }
  | { kind: 'organized'; name: string; tabs: SavedTab[] };

type CreationRequest = { source: CreationSource; resolve: (created?: Workspace) => void };
type Options = {
  liveWindow: LiveWindow;
  workspaceCount: number;
  ready: boolean;
  busy: boolean;
  message: string;
  clearMessage: () => void;
  create: (draft: WorkspaceDraft) => Promise<Workspace | undefined>;
};

// A caller can keep its selection or organizer draft until creation succeeds.
export function useWorkspaceCreator({ liveWindow, workspaceCount, ready, busy, message, clearMessage, create }: Options) {
  const [request, setRequest] = useState<CreationRequest>();
  function startCreation(source: CreationSource): Promise<Workspace | undefined> {
    if (!ready || busy || request) return Promise.resolve(undefined);
    clearMessage();
    return new Promise(resolve => setRequest({ source, resolve }));
  }
  function finish(created?: Workspace) {
    if (!created) clearMessage();
    setRequest(undefined);
    request?.resolve(created);
  }
  const creator = request && <WorkspaceCreator source={request.source} current={liveWindow.tabs}
    initialColor={colors[workspaceCount % colors.length]} busy={busy} error={message} onCancel={() => finish()} onSubmit={async draft => {
      const created = await create(draft);
      if (created) finish(created);
    }} />;
  return { creator, startCreation };
}

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const tabCount = (count: number) => `${count} ${count === 1 ? 'tab' : 'tabs'}`;

function AppearancePicker({ value, onChange, onEmoji }: {
  value: WorkspaceAppearance;
  onChange: (appearance: WorkspaceAppearance) => void;
  onEmoji: () => void;
}) {
  return <div className="creatorAppearance">
    <fieldset>
      <legend>Color</legend>
      <div>{colors.map(color => <button key={color} type="button" className="creatorSwatch" data-color={color}
        aria-label={titleCase(color)} title={titleCase(color)} aria-pressed={color === value.color}
        onClick={() => onChange({ ...value, color })}>
        {value.color === color && <NavigationIcon name="check" />}
      </button>)}</div>
    </fieldset>
    <fieldset>
      <legend>Icon</legend>
      <div>
        <button type="button" className="creatorIcon" aria-haspopup="dialog" onClick={onEmoji}>
          <WorkspaceIcon {...value} /> Choose emoji
        </button>
      </div>
    </fieldset>
  </div>;
}

type Props = {
  source: CreationSource;
  current: LiveTab[];
  initialColor: WorkspaceAppearance['color'];
  busy: boolean;
  error: string;
  onSubmit: (draft: WorkspaceDraft) => Promise<void>;
  onCancel: () => void;
};

function WorkspaceCreator({ source, current, initialColor, busy, error, onSubmit, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('name' in source ? source.name : '');
  const [appearance, setAppearance] = useState<WorkspaceAppearance>({ color: initialColor, icon: { emoji: '📁' } });
  const [choosingEmoji, setChoosingEmoji] = useState(false);
  const [mode, setMode] = useState<'blank' | 'window' | 'choose'>(source.kind === 'window' ? 'window' : 'blank');
  const [skipDuplicates, setSkipDuplicates] = useState(source.kind !== 'selection' || source.skipDuplicates);
  const [selection, setSelection] = useState(new Map<number, string>());
  const [history, setHistory] = useState<SavedTab[]>([]);

  const hasHistory = history.length > 0;
  useEffect(() => {
    if (hasHistory) return watchHistoryAccess(granted => { if (!granted) setHistory([]); });
  }, [hasHistory]);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    input.current?.select();
    return () => element.close();
  }, []);

  const fixed = source.kind === 'selection' || source.kind === 'organized';
  const chosen = current.filter(tab => selection.get(tab.id) === tab.url);
  const contents: WorkspaceContents = fixed ? source : mode === 'choose'
    ? { kind: 'selection', tabs: chosen, allWindows: false }
    : mode === 'window' ? { kind: 'window', tabs: current } : { kind: 'blank' };
  const picking = fixed || mode === 'choose';
  const pages = picking ? history : [];
  const tabs = contents.kind === 'blank' ? [] : [...contents.tabs, ...pages];
  const uniqueCount = uniqueTabs(tabs).length;
  const count = skipDuplicates ? uniqueCount : tabs.length;
  const canCreate = !busy && !!name.trim() && (contents.kind === 'blank' || !!count);

  return <dialog ref={dialog} className="workspaceCreator" aria-labelledby="create-title"
    onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
    onKeyDown={event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') event.preventDefault();
    }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (canCreate) void onSubmit({ name, appearance, contents, history: pages, skipDuplicates });
    }}>
      <div className="creatorHeading">
        <h2 id="create-title">New workspace</h2>
        <button type="button" className="creatorClose" aria-label="Close" disabled={busy} onClick={onCancel}>×</button>
      </div>
      <div className="creatorScroll">
        <fieldset className="creatorBody" disabled={busy}>
          <label className="creatorName">Workspace name
            <input ref={input} type="text" required placeholder="e.g. Design research" autoComplete="off"
              value={name} onChange={event => setName(event.currentTarget.value)} />
          </label>
          <AppearancePicker value={appearance} onChange={setAppearance} onEmoji={() => setChoosingEmoji(true)} />
          <fieldset className="creatorStart">
            <legend>{fixed ? 'Include pages' : 'Start with'}</legend>
            {!fixed && <div className="creatorModes">
              <button type="button" aria-pressed={mode === 'blank'} onClick={() => setMode('blank')}>Empty</button>
              <button type="button" aria-pressed={mode === 'window'} disabled={!current.length}
                onClick={() => setMode('window')}>This window</button>
              <button type="button" aria-pressed={mode === 'choose'}
                onClick={() => setMode('choose')}>Choose tabs</button>
            </div>}
            {contents.kind === 'blank' ? <p>You can add tabs later or choose pages from history.</p>
              : picking ? <WorkspaceTabPicker current={current} fixed={fixed ? source.tabs : undefined}
                selection={selection} onSelection={setSelection} history={history} onHistory={setHistory} />
                : tabs.length ? <TabList tabs={tabs} /> : <p>No web tabs in this window.</p>}
            {uniqueCount < tabs.length && <label className="creatorDuplicates">
              <input type="checkbox" checked={skipDuplicates} onChange={event => setSkipDuplicates(event.currentTarget.checked)} />
              Skip duplicate URLs
            </label>}
            {contents.kind !== 'blank' && <p role="status">{count ? `${tabCount(count)} will be saved.` : 'Select a page or start empty.'}</p>}
          </fieldset>
        </fieldset>
      </div>
      {error && <p className="creatorError" role="alert">{error}</p>}
      <div className="creatorButtons">
        <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button className="primary" type="submit" disabled={!canCreate}>{busy ? 'Creating…' : 'Create workspace'}</button>
      </div>
    </form>
    {choosingEmoji && <EmojiPicker onClose={() => setChoosingEmoji(false)} onPick={emoji => {
      setAppearance({ ...appearance, icon: { emoji } });
      setChoosingEmoji(false);
    }} />}
  </dialog>;
}
