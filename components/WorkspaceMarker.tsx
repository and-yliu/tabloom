import type { Workspace } from '../services/workspaces';

export const colors = ['sage', 'lavender', 'blue', 'amber'] as const;
export const icons = { circle: '●', square: '■', diamond: '◆', star: '✦' } as const;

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
