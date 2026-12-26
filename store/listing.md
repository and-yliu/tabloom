# Tabloom

English · Free · Public · Chrome 123 or later

[Privacy policy](https://and-yliu.github.io/tabloom-privacy/) · [Source and support](https://github.com/and-yliu/tabloom)

## Short description

Save tabs as local workspaces, organize open windows, and resume in a new window or tab group. Includes site blocks and breaks.

## Store description

Save the tabs for a project, leave yourself a note, and choose which page to start with next time. Tabloom reopens your workspace in a new window or a new Chrome tab group. Your existing tabs stay open and in place.

Click Tabloom in the toolbar to create an empty workspace, choose individual tabs, or save the whole window. Open the full page to select individual tabs or an entire Chrome group, search across windows, and review duplicate tabs before closing any. Auto-organize suggests workspaces from page titles and domains. You decide which groups to save.

Search saved titles, URLs, workspace names, and notes. With optional history access, you can reopen past pages in Recent or add them directly to a new workspace under Choose tabs → History. Tabloom keeps no separate browsing history.

To limit distractions during a browsing session, block domains for a set time or until you allow them again. Start a break yourself or schedule reminders. A break covers accessible web pages across windows for 1–30 minutes and cannot end early. Tabs stay open.

Tabloom keeps workspaces in your Chrome profile on this device. Search, suggestions, and summaries run locally without an account or external AI service. Tabloom saves page addresses and titles. Unsaved form entries and page state are not restored.

If you enable Tabloom in Incognito, it asks before saving private tabs. Saved titles and URLs remain visible in regular windows. Recent and history search are unavailable in Incognito.

## Single purpose

Help users manage a browsing session in Chrome by organizing its tabs into local workspaces, limiting interruptions during the session, and reopening saved pages when they return.

## Permission explanations

| Permission | Why Tabloom uses it |
| --- | --- |
| `tabs` | Read titles, URLs, and tab status across windows to list, search, save, and compare tabs, focus a chosen tab, and review duplicates before closing confirmed copies. |
| `storage` | Save workspaces, notes, blocked domains, expiration times, and break settings locally and keep the panel, full page, and background worker up to date. |
| `scripting` | Display bundled reminders and countdowns on existing and newly opened web pages while a reminder or break is active. |
| `sidePanel` | Open the save, search, and resume controls beside the current page when the user clicks the toolbar icon. |
| `tabGroups` | Read Chrome group names for selection and saving, then name and color newly restored groups. |
| `declarativeNetRequest` | Redirect top-level visits to domains the user blocks and their subdomains to a notice packaged with the extension. |
| `alarms` | Trigger scheduled reminders or breaks, clean up expired countdowns, and remove timed blocks while the panel is closed. |
| `favicon` | Display site icons from Chrome’s favicon service beside open, saved, and recent pages. |
| `history` (optional) | Search Chrome history in Recent or during workspace creation. Tabloom shows up to 200 matching pages. You can create workspaces without granting history access. |
| `http://*/*` and `https://*/*` | Users can block any web domain. Breaks also cover eligible pages across windows, including new pages opened during the countdown. Site access lets Chrome apply those redirects and display the overlays wherever needed. |

## Data handling and remote code

Tabloom processes tab and group metadata locally. Saved workspaces include full URLs, titles, names, notes, starting pages, appearance, and update times. Full URLs can contain sensitive search terms. Chrome stores workspaces, site blocks, break settings and timers, and view preferences in the local profile. Workspaces, blocks, and break settings are shared between regular and Incognito windows when Incognito access is enabled.

Users can remove saved tabs, delete workspaces, allow blocked sites, and change settings. Uninstalling removes the extension’s local data. Tabloom does not collect page text, form contents, or keystrokes. It does not upload browsing data to a developer server, analytics provider, advertiser, or AI service. Opening a page starts normal browser navigation. Copy URL writes the selected address to the system clipboard.

All executable code ships in the extension package. Tabloom does not download or run remote code.

## Reviewer instructions

No login or payment required. Open two web pages in a fresh Chrome profile.

1. Click Tabloom in the toolbar. Choose Save window, enter a name, and click Create workspace.
2. Choose Open full page and open the workspace. Under Details > Add resume context, enter a note, select the second page as the starting tab, and click Save context. Reload to check persistence.
3. Choose Restore > Open as a group in this window. Check that the second page is active and the original tabs remain open.
4. Return to Tabloom. Choose Open tabs > Duplicates > Review duplicates > Cancel to leave all copies open.
5. Choose New workspace > Choose tabs > History > Allow history access. Search for a visited page and add it to the workspace without reopening it.
6. In Blocked websites, block `example.com`, visit it to see the notice, then choose Manage blocklist > Allow.
7. In Settings, choose Start 1-minute break. Switch to a web page. The countdown cannot end early and clears after one minute.
