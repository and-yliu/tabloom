import type { Workspace, WorkspaceAppearance } from '../../services/workspaces';

const colors = ['sage', 'lavender', 'blue', 'amber'] as const;
const icons = { circle: '●', square: '■', diamond: '◆', star: '✦' } as const;

function defaultColor(id: string) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return colors[hash % colors.length];
}

export function WorkspaceMarker({ workspace }: { workspace: Workspace }) {
  const { color = defaultColor(workspace.id), icon = 'circle' } = workspace.appearance ?? {};
  return <span className="desktopWorkspaceMarker" data-color={color} aria-hidden="true">{icons[icon] ?? icons.circle}</span>;
}

export default function WorkspaceAppearanceControls({ workspace, busy, onChange }: {
  workspace: Workspace;
  busy: boolean;
  onChange: (appearance: WorkspaceAppearance) => void;
}) {
  const appearance = workspace.appearance ?? {};
  return <fieldset className="appearanceControls" disabled={busy}>
    <legend>Workspace appearance</legend>
    <label>Color <select value={appearance.color ?? 'automatic'} onChange={event => {
      const color = colors.find(candidate => candidate === event.currentTarget.value);
      const updated = { ...appearance };
      if (color) updated.color = color;
      else delete updated.color;
      onChange(updated);
    }}>
      <option value="automatic">Automatic</option>
      {colors.map(color => <option key={color} value={color}>{color}</option>)}
    </select></label>
    <label>Icon <select value={appearance.icon ?? 'circle'} onChange={event => {
      const icon = Object.keys(icons).find(candidate => candidate === event.currentTarget.value) as WorkspaceAppearance['icon'];
      onChange({ ...appearance, icon });
    }}>
      {Object.entries(icons).map(([icon, glyph]) => <option key={icon} value={icon}>{glyph} {icon}</option>)}
    </select></label>
  </fieldset>;
}
