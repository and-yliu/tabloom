# Tabloom
Local-first browser workspace extension. Chrome MV3, WXT, React, TypeScript, Tailwind.

Tabloom requires Chrome 123 or later. Read the [privacy policy](https://and-yliu.github.io/tabloom-privacy/) for details about storage and permissions. When you enable Tabloom in Incognito, it asks before saving tabs. Saved titles and URLs stay visible in regular windows.

## Run locally
Install Node.js 22+ and npm. From this directory run `npm install`, then `npm run dev` to launch the development browser. Click the Tabloom toolbar icon to open the side panel. Alternatively run `npm run build`, visit `chrome://extensions`, enable Developer mode, select Load unpacked, and choose `.output/chrome-mv3`.

## Create a workspace

Choose **New workspace** in Overview or the side panel, click **+** beside Workspaces in the sidebar, or choose **Create workspace** in search. Enter a name and choose a color and icon. New workspaces start with 📁. Click **Choose emoji** to search, browse categories, or paste your own emoji. You can change it later under **Details → Icon → Choose emoji**. **Empty** is the default, so you can start a workspace even when no web tabs are open.

Select **This window** to include all its web tabs or **Choose tabs** to search this window and select pages. If a URL appears more than once, clear **Skip duplicate URLs** to keep extra copies. Choose **Create workspace** to save. On the full page, the new workspace opens for editing. **Cancel** or Escape returns you to where you started without saving.

Under **Choose tabs**, switch between **Open tabs** and **History**. Choose **Allow history access** if prompted. Search up to 200 matching web pages from Chrome history, most recent first. Check pages across searches, then use **Review selected pages** to check or remove history selections. You can combine them with open tabs or create a workspace entirely from history. Only selected titles and URLs are saved when you create the workspace. No pages reopen during creation. History search is optional and unavailable in Incognito.

## Side panel

Choose **Save window** to open the creation dialog with **This window** selected. To add only new URLs to an existing workspace, choose **Add to** and pick the workspace. **Manage tabs** opens the full-page tab manager.

Search saved workspaces, tabs, and notes. Expand a workspace to read its note, open a saved page, or choose **Manage workspace** to edit it on the full page. Select **Resume** and choose **Open as a group in this window** or **Open in a new window**. Both options keep your current tabs open. You can also start a break from the bottom of the panel.

Both views share data in `chrome.storage.local`. Browser-internal pages are excluded. Restoring URLs does not restore unsaved form content or page state.

## Full page

Choose **Open full page** to see **Overview**. Sort workspaces by recent updates, name, or tab count. Tabloom remembers your choice on this device. Use **Restore** on a card or inside a workspace to choose a tab group or a new window. You can also right-click the workspace in the sidebar for both options. Use the card’s **⋯** menu to rename or delete it.

Open a workspace to manage saved tabs. Use a tab’s **⋯** menu to move it, or drag it onto another workspace in the navigation sidebar. These moves affect saved sessions only.

In the full-page view, open **Recent** and choose **Allow history access** to search Chrome history. Recent shows up to 200 matching web pages by last visit, grouped by day. Select a page to open it in a new tab. Tabloom keeps no separate history and disables this view in Incognito.

## Open tabs

In the full-page view, choose **Open tabs** and switch between **This window** and **All windows**. Search titles or URLs, filter by **Unsaved** or **Duplicates**, and click a title to focus its tab. Workspace names indicate exact URL matches. **Auto-organize** reviews the visible results.

Select individual tabs, a Chrome group, or all shown results. **New workspace…** brings the selection into the creation dialog. **Add to workspace** saves it directly to an existing workspace. Selections survive searches and filters. Switching back to **This window** drops selections from other windows. **Skip duplicate URLs** excludes URLs already in the destination and repeated copies within the selection. **Select Chrome group** uses the group’s name by default and leaves its tabs open. For individual saves, try dragging tabs onto workspace cards with **Quick save** in **Overview**.

Under **Duplicates**, review the proposed list before confirming closure. Tabloom protects active and pinned tabs and keeps at least one copy of each URL across the chosen scope.

Choose **Auto-organize** to review up to five suggested workspaces. A suggestion needs related titles across at least two distinct URLs, or three in a window with at least 20 distinct web pages. Expand **Unassigned tabs** to review everything else. Rename, reassign, or add a group, then save the groups you want individually into new or existing workspaces.

**Workspace suggestions** appears when an unsaved open tab closely matches an existing workspace. Save the tab there or dismiss the suggestion for this view.

Grouping and naming use local text similarity and domain matches. Summaries use saved metadata. There are no accounts, model downloads, external AI calls, or page-content reads.

## Block distracting websites

On the full page, open **Blocked websites**, add a domain such as `example.com`, and choose whether to block it for a preset duration, until an exact local date and time, or until you allow it. Tabloom replaces visits to that domain or any of its subdomains with a local blocked-page notice and removes timed blocks automatically. The list stays in `chrome.storage.local`. Tabloom does not send browsing data anywhere.

## Set up breaks

In full-page **Settings**, use **Break length** to set a duration of 1–30 minutes. Use the + and − buttons or type a whole number and press Enter. The default is one minute. Changes apply to future breaks and leave the current countdown and next scheduled time unchanged.

Set **Break schedule** to **Every hour** or **Every 2 hours**. The schedule starts when you enable it and works with the panel closed. By default, a reminder appears on web pages for one minute. Start a break, select **Skip**, or let the reminder disappear. Select **Off** to stop scheduling breaks.

Check **Start breaks automatically** to skip the prompt. Once a break starts, a shared countdown covers open and newly opened web pages across windows for the full duration. You can’t dismiss it early. Tabs stay open and become interactive again automatically. Your blocklist stays in effect.

You can also start a break anytime from the side panel or full-page **Settings**. This restarts the interval. Tabloom skips intervals missed by a minute or more during sleep or a browser restart.

Tabloom stores the schedule locally and uses Chrome’s `scripting` permission to show reminders and countdowns. Chrome’s internal pages, the Chrome Web Store, and sites where you’ve withheld extension access are exempt. If you’re updating an unpacked install, reload Tabloom at `chrome://extensions` after building.

## Pick up where you left off

Open a workspace on the full page and choose **Details**. Review the local session summary or add resume context to capture a short **Where I left off** note and optionally choose a starting tab. Both restore options open the saved pages in order and activate the chosen starting tab.

Opening as a group creates a new Chrome tab group named after the workspace. Only newly opened tabs join the group, even if the same pages are already open or a group has the same name.

Workspace search checks names, notes, saved titles, and URLs. It ranks literal matches and recognizes a small set of related English terms, such as **flight** and **airfare**. Search runs locally.

## Chrome Web Store release

Run the checks below, then run `npm run zip`. Upload the versioned Chrome ZIP from `.output/`. The [listing](store/listing.md) covers permissions, data handling, and reviewer steps. The [store icon](public/icon/128.png) and [screenshots](store/screenshots/) are ready for the listing. Screenshots use fictional workspaces.

The [policy website](https://github.com/and-yliu/tabloom-privacy) is deployed separately. When data handling changes, update [PRIVACY.md](PRIVACY.md), [the standalone page](store/privacy/index.html), and the public site's `index.html` together.

## Checks
`npm test`, `npm run check`, and `npm run build` after installing dependencies. Manually verify save, rename, search, delete, restart persistence and restore in a new window. For tab moves, create two workspaces on the full page and try both the menu and drag-and-drop. After a Chrome restart, search for the moved tab and resume the destination. Confirm the original browser tabs stay open. Check the panel at a narrow width in light and dark mode. Try each shortcut and confirm that the full page opens at the expected workspace, Open tabs, Overview, or Settings. Sort Overview and verify the order after reload.

In **Open tabs**, select tabs across different live searches and save them into an existing workspace. Save a native Chrome group and check its name and tabs. Open the organizer on a crowded window, review the examples, rename or reassign a tab, and save one proposal. Verify that the saved tabs survive a Chrome restart. In a saved workspace's domain, open a different page and try accepting and dismissing suggestions. Check the session recap after moving tabs. If using two panels, verify that saving from stale state surfaces a conflict and refreshes saved workspaces.

Add resume context in the full-page view, verify it appears in the side panel, and search using different words from the saved title. Restart Chrome, check the note persists, then try both restore options. Confirm the chosen tab is active in each case. Open the same workspace as a group twice and check that the two groups are separate and existing tabs stay in place.
