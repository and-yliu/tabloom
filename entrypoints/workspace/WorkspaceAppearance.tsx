import type { Workspace, WorkspaceAppearance } from '../../services/workspaces';
import ActionMenu from './ActionMenu';

const colors = ['sage', 'lavender', 'blue', 'amber'] as const;
const icons = { circle: '●', square: '■', diamond: '◆', star: '✦' } as const;
const iconOptions = ['circle', 'square', 'diamond', 'star'] as const;
const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function defaultColor(id: string) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return colors[hash % colors.length];
}

export function WorkspaceMarker({ workspace, railLabel }: { workspace: Workspace; railLabel?: boolean }) {
  const { color = defaultColor(workspace.id), icon = 'circle' } = workspace.appearance ?? {};
  return <span className="desktopWorkspaceMarker" data-color={color} aria-hidden="true">
    <span className="workspaceGlyph">{icons[icon] ?? icons.circle}</span>
    {railLabel && <span className="workspaceRailGlyph">
      {workspace.appearance?.icon ? icons[icon] : Array.from(workspace.name.trim())[0]?.toLocaleUpperCase() || '●'}
    </span>}
  </span>;
}

export default function WorkspaceAppearanceControls({ workspace, busy, onChange }: {
  workspace: Workspace;
  busy: boolean;
  onChange: (appearance: WorkspaceAppearance) => void;
}) {
  const appearance = workspace.appearance ?? {};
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
      <ActionMenu label="Workspace icon" disabled={busy} actions={iconOptions.map(icon => ({
        label: `${icons[icon]} ${titleCase(icon)}`, checked: icon === (appearance.icon ?? 'circle'),
        run: () => onChange({ ...appearance, icon }),
      }))}>{icons[appearance.icon ?? 'circle']} {titleCase(appearance.icon ?? 'circle')} ▾</ActionMenu>
    </div>
  </fieldset>;
}
