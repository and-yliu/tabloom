import type { Workspace, WorkspaceAppearance } from '../services/workspaces';
import './workspaceMarker.css';

export const colors = ['sage', 'lavender', 'blue', 'amber'] as const;
const icons = { circle: '●', square: '■', diamond: '◆', star: '✦' } as const;

function defaultColor(id: string) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return colors[hash % colors.length];
}

export function WorkspaceIcon({ color = 'sage', icon, railLabel }: WorkspaceAppearance & { railLabel?: string }) {
  const glyph = typeof icon === 'object' ? icon.emoji : icons[icon ?? 'circle'] ?? icons.circle;
  return <span className="desktopWorkspaceMarker" data-color={color} aria-hidden="true">
    <span className="workspaceGlyph">{glyph}</span>
    {railLabel && <span className="workspaceRailGlyph">
      {icon ? glyph : Array.from(railLabel.trim())[0]?.toLocaleUpperCase() || icons.circle}
    </span>}
  </span>;
}

export function WorkspaceMarker({ workspace, railLabel }: { workspace: Workspace; railLabel?: boolean }) {
  const { color = defaultColor(workspace.id), icon } = workspace.appearance ?? {};
  return <WorkspaceIcon color={color} icon={icon} railLabel={railLabel ? workspace.name : undefined} />;
}
