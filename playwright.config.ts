// Runs browser tests against the overlay server, desktop manager and marketing site.
import { defineConfig } from '@playwright/test';

import { dataMode } from '#common/constants/data-mode.ts';
import { logLevel } from '#common/constants/log-level.ts';

const baseURL = 'http://127.0.0.1:4173';

const overlayServerEnv = {
  NODE_ENV: 'development',
  DATA_MODE: dataMode.MOCK,
  POLL_INTERVAL_MS: '100',
  LOG_LEVEL: logLevel.INFO,
};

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
        'npm run desktop:manager:build && vite preview --config vite.overlay-manager.config.ts --host 127.0.0.1 --port 4177 --strictPort',
      url: 'http://127.0.0.1:4177',
      reuseExistingServer: false,
    },
    {
      command: [
        'npm run h2h:build',
        'npm run weather:build',
        'npm run car:build',
        'npm run fuel:build',
        'npm run spotter:build',
        'npm run traffic:build',
        'node src/server/server.ts',
      ].join(' && '),
      // Only checks server readiness. Test navigation uses use.baseURL.
      url: `${baseURL}/h2h`,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: {
        ...overlayServerEnv,
        DUMP_FILE_PATH: 'fixture/shared-memory_multiclass.bin',
        PORT: '4173',
      },
    },
    {
      command: 'node src/server/server.ts',
      url: 'http://127.0.0.1:4175/car',
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
      env: {
        ...overlayServerEnv,
        DUMP_FILE_PATH: 'fixture/shared-memory_p217.bin',
        PORT: '4175',
      },
    },
    {
      command: 'npm run site:build -- --serve --port=4174',
      url: 'http://127.0.0.1:4174/h2h-iracing/',
      reuseExistingServer: false,
    },
  ],
});
