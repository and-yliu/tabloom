import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

const webPages = ['http://*/*', 'https://*/*'];

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Tabloom',
    description: 'Save tabs as local workspaces, organize open windows, and resume in a new window or tab group. Includes site blocks and breaks.',
    minimum_chrome_version: '123',
    incognito: 'split',
    permissions: ['tabs', 'storage', 'scripting', 'sidePanel', 'tabGroups', 'declarativeNetRequest', 'alarms', 'favicon'],
    optional_permissions: ['history'],
    host_permissions: webPages,
    web_accessible_resources: [{ resources: ['blocked.html'], matches: webPages }],
    action: {
      default_title: 'Open Tabloom',
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png' },
    },
  },
});
