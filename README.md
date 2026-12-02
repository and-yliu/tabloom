# Tabloom
Local-first browser workspace starter. Chrome MV3, WXT, React, TypeScript, Tailwind.

## Run locally
Install Node.js 22+ and npm. From this directory run `npm install`, then `npm run dev` to launch the development browser. Click the Tabloom toolbar icon to open the side panel. Alternatively run `npm run build`, visit `chrome://extensions`, enable Developer mode, select Load unpacked, and choose `.output/chrome-mv3`.

## Features
Save the current window's HTTP(S) tabs, search saved workspaces, rename/delete workspaces, expand saved tabs, move them between workspaces, and resume a workspace in a new window without closing existing tabs. Data stays in chrome.storage.local. Browser-internal pages are excluded. Restoring URLs does not restore unsaved form content or page state.

To move a saved tab, expand its workspace and choose a destination under **Move to workspace…**, or drag the tab onto another workspace card. Moves update the saved sessions on this device.

## Checks
`npm run check` and `npm run build` after installing dependencies. Manually verify save, rename, search, delete, restart persistence and restore in a new window. For tab moves, create two workspaces and try both the picker and drag-and-drop. After a Chrome restart, search for the moved tab and resume the destination. Confirm the original browser tabs stay open. Repeat at a narrow side panel width in light and dark mode.

## Next
Live tab updates, multi-panel write coordination, tab drag-and-drop, recovery/export, automatic grouping and optional AI summaries. No account or AI calls in the starter.
