import { loadBlocklist, subscribeToBlocklist, type BlockedSite } from '../services/blocklist';

export default defineBackground(() => {
  void browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

  // Chrome shares the dynamic ruleset with Incognito. Only one worker should update it.
  if (browser.extension.inIncognitoContext) return;

  async function updateBlockRules(sites: BlockedSite[]) {
    const existing = await browser.declarativeNetRequest.getDynamicRules();
    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existing.map(rule => rule.id),
      addRules: sites.map((site, index) => ({
        id: index + 1,
        priority: 1,
        action: { type: 'redirect' as const, redirect: { extensionPath: '/blocked.html' } },
        condition: {
          urlFilter: `||${site.hostname}^`,
          resourceTypes: ['main_frame' as const],
        },
      })),
    });
  }

  void loadBlocklist().then(updateBlockRules).catch(console.error);
  subscribeToBlocklist(sites => {
    void updateBlockRules(sites).catch(console.error);
  });
});
