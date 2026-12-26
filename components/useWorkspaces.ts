import { useEffect, useRef, useState } from 'react';
import { useWorkspaceCreator } from './WorkspaceCreator';
import {
  currentTabs, isIncognito, load, prepareWorkspace, restore, save, subscribeToCurrentTabs, subscribeToWorkspaces, tabSnapshot, uniqueTabs,
  type LiveWindow, type RestoreTarget, type SavedTab, type Workspace,
} from '../services/workspaces';

export function useWorkspaces() {
  const [items, setItems] = useState<Workspace[]>([]);
  const [liveWindow, setLiveWindow] = useState<LiveWindow>({ tabs: [], groups: [] });
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  useEffect(() => {
    let active = true;
    let storageChanged = false;
    const unsubscribeWorkspaces = subscribeToWorkspaces(value => {
      storageChanged = true;
      setItems(value);
      setReady(true);
    });
    void load().then(value => {
      if (active && !storageChanged) {
        setItems(value);
        setReady(true);
      }
    }).catch(error => {
      if (active) setMessage(String(error));
    });

    const unsubscribe = subscribeToCurrentTabs(setLiveWindow, error => setMessage(String(error)));
    return () => {
      active = false;
      unsubscribe();
      unsubscribeWorkspaces();
    };
  }, []);

  async function run(fn: () => Promise<void>) {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await fn();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function commit(next: Workspace[]) {
    const latest = await save(next, items);
    if (latest) {
      setItems(latest);
      throw new Error('Workspaces changed in another panel. Review the latest changes and try again.');
    }
    setItems(next);
  }

  function confirmPrivateTabs() {
    if (isIncognito() && !confirm('Save these Incognito tabs? Their titles and URLs will stay visible in regular windows after you leave Incognito.')) {
      throw new Error('Save canceled.');
    }
  }

  const { creator, startCreation } = useWorkspaceCreator({
    liveWindow, workspaceCount: items.length, busy, ready, message, clearMessage: () => setMessage(''),
    create: async draft => {
      let created: Workspace | undefined;
      await run(async () => {
        const workspace = await prepareWorkspace(draft);
        if (workspace.tabs.length) confirmPrivateTabs();
        await commit([workspace, ...items]);
        created = workspace;
        setMessage(`Created ${workspace.name}.`);
      });
      return created;
    },
  });

  async function addTabsToWorkspace(selected: SavedTab[], destinationId: string, skipDuplicates: boolean) {
    const destination = items.find(workspace => workspace.id === destinationId);
    if (!destination) throw new Error('Choose an available workspace.');
    const snapshots = selected.map(tabSnapshot);
    const toSave = skipDuplicates ? uniqueTabs(snapshots, destination.tabs) : snapshots;
    if (!toSave.length) throw new Error('These URLs are already saved in the destination.');
    confirmPrivateTabs();
    const workspace = { ...destination, tabs: [...destination.tabs, ...toSave], updatedAt: Date.now() };
    await commit(items.map(item => item === destination ? workspace : item));
    setMessage(`Saved ${toSave.length} ${toSave.length === 1 ? 'tab' : 'tabs'} to ${workspace.name}.`);
    return workspace;
  }

  function saveWindow(destinationId: string) {
    return run(async () => {
      const latest = await currentTabs();
      if (!latest.length) throw new Error('Open a web page in this window to save it.');
      await addTabsToWorkspace(latest, destinationId, true);
    });
  }

  function resumeWorkspace(workspace: Workspace, target: RestoreTarget) {
    void run(async () => {
      const result = await restore(workspace, target);
      const opened = target === 'group' ? 'Opened as a tab group in this window.' : 'Opened in a new window.';
      setMessage(result === 'opened' ? opened : `${opened} The starting tab could not be focused.`);
    });
  }

  return {
    items, liveWindow, ready, busy, message, setMessage, run, commit,
    creator, startCreation, saveWindow, addTabsToWorkspace, resumeWorkspace,
  };
}
