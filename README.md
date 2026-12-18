# Tabloom
Local-first browser workspace extension. Chrome MV3, WXT, React, TypeScript, Tailwind.

## Run locally
Install Node.js 22+ and npm. From this directory run `npm install`, then `npm run dev` to launch the development browser. Click the Tabloom toolbar icon to open the side panel. Alternatively run `npm run build`, visit `chrome://extensions`, enable Developer mode, select Load unpacked, and choose `.output/chrome-mv3`.

## Features
Save the current window's HTTP(S) tabs, search saved workspaces, rename/delete workspaces, expand saved tabs, move them between workspaces, and resume a workspace in a new window without closing existing tabs. Data stays in chrome.storage.local. Browser-internal pages are excluded. Restoring URLs does not restore unsaved form content or page state.

To move a saved tab, expand its workspace and choose a destination under **Move to workspace…**, or drag the tab onto another workspace card. Moves update the saved sessions on this device.

In the full-page view, open **Recent** and choose **Allow history access** to search Chrome history. Recent shows up to 200 matching web pages by last visit, grouped by day. Select a page to open it in a new tab. Tabloom keeps no separate history and disables this view in Incognito.

## Open tabs

In the full-page view, choose **Open tabs** and switch between **This window** and **All windows**. Search titles or URLs, filter by **Unsaved** or **Duplicates**, and click a title to focus its tab. Workspace names indicate exact URL matches. **Auto-organize** reviews the visible results.

Select individual tabs, a Chrome group, or all shown results to save to a new or existing workspace. Selections survive searches and filters. Switching back to **This window** drops selections from other windows. Use **Overview** to browse saved workspaces or **Quick save** to drag open tabs into them.

Under **Duplicates**, review the proposed list before confirming closure. Tabloom protects active and pinned tabs and keeps at least one copy of each URL across the chosen scope.

## Organize a window in the side panel

Open **Find and save open tabs** to search titles and URLs, jump to a tab, or select tabs across different searches. Save the selection to a new or existing workspace. **Skip duplicate URLs** excludes URLs already in the destination and repeated copies within the selection. Select **Save Chrome group** to capture an existing group's web tabs and use its name by default. The live group stays open.

Choose **Organize current window** to review up to five suggested workspaces. A suggestion needs related titles across at least two distinct URLs, or three in a window with at least 20 distinct web pages. Expand **Unassigned tabs** to review everything else. Rename, reassign, or add a group, then save the groups you want individually into new or existing workspaces.

**Workspace suggestions** appears when an unsaved open tab closely matches an existing workspace. Save the tab there or dismiss the suggestion for this panel session. Workspace cards show a short recap derived from saved tab titles and domains.

Grouping and naming use local text similarity and domain matches. Summaries use saved metadata. There are no accounts, model downloads, external AI calls, or page-content reads.

## Block distracting websites

Open **Blocked websites**, add a domain such as `example.com`, and choose whether to block it for a preset duration, until an exact local date and time, or until you allow it. Tabloom replaces visits to that domain or any of its subdomains with a local blocked-page notice and removes timed blocks automatically. The list stays in `chrome.storage.local`; Tabloom does not send browsing data anywhere.

## Set up breaks

In the side panel or full-page **Settings**, use **Break length** to set a duration of 1–30 minutes. Use the + and − buttons or type a whole number and press Enter. The default is one minute. Changes apply to future breaks and leave the current countdown and next scheduled time unchanged.

Set **Break schedule** to **Every hour** or **Every 2 hours**. The schedule starts when you enable it and works with the panel closed. By default, a reminder appears on web pages for one minute. Start a break, select **Skip**, or let the reminder disappear. Select **Off** to stop scheduling breaks.

Check **Start breaks automatically** to skip the prompt. Once a break starts, a shared countdown covers open and newly opened web pages across windows for the full duration. You can’t dismiss it early. Tabs stay open and become interactive again automatically. Your blocklist stays in effect.

You can also start a break anytime from the side panel or full-page **Settings**. This restarts the interval. Tabloom skips intervals missed by a minute or more during sleep or a browser restart.

Tabloom stores the schedule locally and uses Chrome’s `scripting` permission to show reminders and countdowns. Chrome’s internal pages, the Chrome Web Store, and sites where you’ve withheld extension access are exempt. If you’re updating an unpacked install, reload Tabloom at `chrome://extensions` after building.

## Pick up where you left off

Choose **Open full page** from the side panel for a wider workspace view. Both views use the same local workspace data. Add resume context to a workspace to capture a short **Where I left off** note and optionally choose a starting tab. **Resume** restores the saved pages in order in a new window and activates the chosen tab there.

Workspace search checks names, notes, saved titles, and URLs. It ranks literal matches and recognizes a small set of related English terms, such as **flight** and **airfare**. Search runs locally.

## Checks
`npm test`, `npm run check`, and `npm run build` after installing dependencies. Manually verify save, rename, search, delete, restart persistence and restore in a new window. For tab moves, create two workspaces and try both the picker and drag-and-drop. After a Chrome restart, search for the moved tab and resume the destination. Confirm the original browser tabs stay open. Repeat at a narrow side panel width in light and dark mode.

For V0.2, select tabs across different live searches and save them into an existing workspace. Save a native Chrome group and check its name and tabs. Open the organizer on a crowded window, review the examples, rename or reassign a tab, and save one proposal. Verify that the saved tabs survive a Chrome restart. In a saved workspace's domain, open a different page and try accepting and dismissing suggestions. Check the session recap after moving tabs. If using two panels, verify that saving from stale state surfaces a conflict and refreshes saved workspaces.

For V0.3, add resume context in the full-page view, verify it appears in the side panel, and search using different words from the saved title. Restart Chrome, check the note persists, then resume and confirm that the chosen tab is active in the new window.
