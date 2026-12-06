import { useId, useState } from 'react';
import type { ResumeContext, Workspace } from '../../services/workspaces';

type Props = {
  workspace: Workspace;
  busy: boolean;
  onSave: (expected: ResumeContext, next: ResumeContext) => Promise<boolean>;
};

export default function WorkspaceContext({ workspace, busy, onSave }: Props) {
  const noteId = useId();
  const [draft, setDraft] = useState<ResumeContext>();
  const [expected, setExpected] = useState<ResumeContext>({});
  const startingTab = workspace.tabs.find(tab => tab.url === workspace.startingUrl);
  const choices = [...new Map(workspace.tabs.map(tab => [tab.url, tab])).values()];

  if (draft) {
    return (
      <form className="resumeContext" onSubmit={async event => {
        event.preventDefault();
        if (await onSave(expected, draft)) setDraft(undefined);
      }}>
        <label htmlFor={noteId}>Where I left off</label>
        <textarea id={noteId} rows={3} maxLength={1000} disabled={busy} value={draft.note ?? ''}
          onChange={event => setDraft({ ...draft, note: event.currentTarget.value })} />
        <label className="stack">Starting tab
          <select disabled={busy} value={draft.startingUrl ?? ''}
            onChange={event => setDraft({ ...draft, startingUrl: event.currentTarget.value })}>
            <option value="">Use browser default</option>
            {draft.startingUrl && !choices.some(tab => tab.url === draft.startingUrl) &&
              <option value={draft.startingUrl} disabled>Tab no longer in workspace</option>}
            {choices.map(tab => <option key={tab.url} value={tab.url}>{tab.title}</option>)}
          </select>
        </label>
        <div className="actions">
          <button className="primary" disabled={busy}>Save context</button>
          <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button>
        </div>
      </form>
    );
  }

  return (
    <div className="resumeContext">
      {workspace.note && <><strong>Where I left off</strong><p className="resumeNote">{workspace.note}</p></>}
      {startingTab && <p className="muted">Starting tab · {startingTab.title}</p>}
      <button type="button" disabled={busy} onClick={() => {
        const context = { note: workspace.note, startingUrl: startingTab?.url };
        setExpected({ note: workspace.note, startingUrl: workspace.startingUrl });
        setDraft(context);
      }}>{workspace.note || startingTab ? 'Edit resume context' : 'Add resume context'}</button>
    </div>
  );
}
