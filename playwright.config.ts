// Runs browser tests against the built desktop frontend and marketing site.
import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4177';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    browserName: 'chromium',
    baseURL,
    viewport: { width: 800, height: 480 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command:
        'npm run desktop:frontend:build && vite preview --config vite.overlay-manager.config.ts --host 127.0.0.1 --port 4177 --strictPort',
      url: baseURL,
      reuseExistingServer: false,
    },
    {
      command: 'npm run site:build -- --serve --port=4174',
      url: 'http://127.0.0.1:4174/h2h-iracing/',
      reuseExistingServer: false,
    },
  ],
});
