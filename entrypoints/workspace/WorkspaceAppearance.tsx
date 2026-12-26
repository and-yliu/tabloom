import { useState } from 'react';
import type { Workspace, WorkspaceAppearance } from '../../services/workspaces';
import { colors, WorkspaceMarker } from '../../components/WorkspaceMarker';
import ActionMenu from '../../components/ActionMenu';
import EmojiPicker from '../../components/EmojiPicker';

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export default function WorkspaceAppearanceControls({ workspace, busy, onChange }: {
  workspace: Workspace;
  busy: boolean;
  onChange: (appearance: WorkspaceAppearance) => void;
}) {
  const appearance = workspace.appearance ?? {};
  const [choosingEmoji, setChoosingEmoji] = useState(false);
  return <fieldset className="appearanceControls" disabled={busy}>
    <legend>Workspace appearance</legend>
    <div className="appearanceControl"><span>Color</span>
      <ActionMenu label="Workspace color" disabled={busy} actions={[
        { label: 'Automatic', checked: !appearance.color, run: () => {
          const next = { ...appearance };
          delete next.color;
          onChange(next);
        } },
        ...colors.map(color => ({ label: titleCase(color), checked: color === appearance.color, run: () => onChange({ ...appearance, color }) })),
      ]}>{titleCase(appearance.color ?? 'automatic')} ▾</ActionMenu>
    </div>
    <div className="appearanceControl"><span>Icon</span>
      <button type="button" aria-haspopup="dialog" onClick={() => setChoosingEmoji(true)}>
        <WorkspaceMarker workspace={workspace} /> Choose emoji
      </button>
    </div>
    {choosingEmoji && <EmojiPicker onClose={() => setChoosingEmoji(false)} onPick={emoji => {
      setChoosingEmoji(false);
      onChange({ ...appearance, icon: { emoji } });
    }} />}
  </fieldset>;
}
