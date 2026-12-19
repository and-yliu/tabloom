import BreakSettings from './BreakSettings';
import NavigationIcon from '../../components/NavigationIcon';
import type { WorkspaceTheme } from './preferences';

function ThemePreview({ scheme }: { scheme: 'light' | 'dark' }) {
  return <svg aria-hidden="true" data-preview={scheme} viewBox="0 0 180 86" preserveAspectRatio="none">
    <rect width="180" height="86" fill="var(--app-bg)" />
    <rect width="48" height="86" fill="var(--sidebar)" />
    <g fill="var(--accent)">
      <rect x="8" y="8" width="9" height="9" rx="3" />
      <rect x="6" y="25" width="36" height="10" rx="3" opacity=".28" />
      <rect x="10" y="29" width="25" height="2" rx="1" />
      <rect x="60" y="30" width="48" height="20" rx="4" opacity=".18" />
      <rect x="116" y="30" width="51" height="20" rx="4" opacity=".1" />
    </g>
    <path d="M22 13h15 M11 43h19 M11 53h24 M11 63h15 M62 60h68 M62 70h50"
      stroke="var(--secondary)" strokeWidth="3" opacity=".4" strokeLinecap="round" />
    <path d="M62 15h39" stroke="var(--text)" strokeWidth="4" opacity=".75" strokeLinecap="round" />
  </svg>;
}

type SettingsProps = {
  theme: WorkspaceTheme;
  onThemeChange: (theme: WorkspaceTheme) => void;
  minutes: number | undefined;
  onError: (message: string) => void;
};

export default function Settings({ theme, onThemeChange, minutes, onError }: SettingsProps) {
  return <section className="desktopUtility settingsPage">
    <div className="workspaceToolbar heading"><h2>Settings</h2></div>
    <div className="settingsContent">
      <BreakSettings minutes={minutes} onError={onError} />
      <div>
        <div className="settingsHeading">
          <h3 id="appearance-title"><NavigationIcon name="appearance" />Appearance</h3>
        </div>
        <div className="themeOptions" role="radiogroup" aria-labelledby="appearance-title">
          {(['system', 'light', 'dark'] as const).map(choice => <label key={choice}>
            <input type="radio" name="workspace-theme" value={choice} checked={theme === choice}
              onChange={() => onThemeChange(choice)} />
            <span className="themePreview">
              {choice !== 'dark' && <ThemePreview scheme="light" />}
              {choice !== 'light' && <ThemePreview scheme="dark" />}
            </span>
            <span className="themeName">{choice === 'system' ? 'System' : choice === 'light' ? 'Light' : 'Dark'}
              {theme === choice && <NavigationIcon name="check" />}
            </span>
          </label>)}
        </div>
      </div>
    </div>
  </section>;
}
