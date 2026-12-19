export type TabOrder = 'saved' | 'title' | 'domain';
export type WorkspaceOrder = 'updated' | 'name' | 'tabs';
export type WorkspaceTheme = 'system' | 'light' | 'dark';

type WorkspaceView = {
  sidebarWidth: number;
  inspectorWidth: number;
  gridView: boolean;
  tabOrder: TabOrder;
  workspaceOrder: WorkspaceOrder;
  theme: WorkspaceTheme;
};

export const sidebarLimits = { min: 180, max: 300 };
export const inspectorLimits = { min: 200, max: 320 };

const key = 'tabloom.workspace-view.v1';
const defaults: WorkspaceView = { sidebarWidth: 222, inspectorWidth: 270, gridView: false, tabOrder: 'saved', workspaceOrder: 'updated', theme: 'system' };

function width(value: unknown, fallback: number, { min, max }: typeof sidebarLimits) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(Math.max(min, Math.min(max, value))) : fallback;
}

export function loadWorkspaceView(): WorkspaceView {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<WorkspaceView> | null;
    if (!saved) return defaults;
    return {
      sidebarWidth: width(saved.sidebarWidth, defaults.sidebarWidth, sidebarLimits),
      inspectorWidth: width(saved.inspectorWidth, defaults.inspectorWidth, inspectorLimits),
      gridView: saved.gridView === true,
      tabOrder: saved.tabOrder === 'title' || saved.tabOrder === 'domain' ? saved.tabOrder : 'saved',
      workspaceOrder: saved.workspaceOrder === 'name' || saved.workspaceOrder === 'tabs' ? saved.workspaceOrder : 'updated',
      theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
    };
  } catch {
    return defaults;
  }
}

export function saveWorkspaceView(view: WorkspaceView) {
  try {
    localStorage.setItem(key, JSON.stringify(view));
  } catch {
    // The workspace view also works when preference storage is unavailable.
  }
}
