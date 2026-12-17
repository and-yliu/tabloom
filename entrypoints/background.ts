import { removeExpiredBlocks, subscribeToBlocklist, type BlockedSite } from '../services/blocklist';
import { watchBreaks } from '../services/break';

const expiryAlarm = 'tabloom-block-expiry';

export default defineBackground(() => {
  void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
  watchBreaks();

  // Chrome shares the dynamic ruleset with Incognito. Only one worker should update it.
  if (browser.extension.inIncognitoContext) return;

  async function updateBlockRules(sites: BlockedSite[]) {
    const active = sites.filter(site => !site.expiresAt || site.expiresAt > Date.now());
    const existing = await browser.declarativeNetRequest.getDynamicRules();
    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existing.map(rule => rule.id),
      addRules: active.map((site, index) => ({
        id: index + 1,
        priority: 1,
        action: { type: 'redirect' as const, redirect: { extensionPath: '/blocked.html' } },
        condition: {
          urlFilter: `||${site.hostname}^`,
          resourceTypes: ['main_frame' as const],
        },
      })),
    });
    await browser.alarms.clear(expiryAlarm);
    const nextExpiry = Math.min(...active.flatMap(site => site.expiresAt ? [site.expiresAt] : []));
    if (Number.isFinite(nextExpiry)) browser.alarms.create(expiryAlarm, { when: nextExpiry });
  }

  void removeExpiredBlocks().then(updateBlockRules).catch(console.error);
  subscribeToBlocklist(sites => {
    void updateBlockRules(sites).catch(console.error);
  });
  browser.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === expiryAlarm) void removeExpiredBlocks().then(updateBlockRules).catch(console.error);
  });
});
