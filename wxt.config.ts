import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Tabloom',
    description: 'Save and resume your browsing workspaces.',
    incognito: 'split',
    permissions: ['tabs', 'storage', 'scripting', 'sidePanel', 'tabGroups', 'declarativeNetRequest', 'alarms', 'favicon'],
    optional_permissions: ['history'],
    host_permissions: ['<all_urls>'],
    web_accessible_resources: [{ resources: ['blocked.html'], matches: ['<all_urls>'] }],
    action: { default_title: 'Open Tabloom' },
  },
});
