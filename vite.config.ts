// Serves the manager and dashboards during development and builds their shared desktop distribution.
import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

import { dashboardType } from '#common/constants/dashboard-type.ts';

export default defineConfig(({ mode }) => {
  const { PORT } = loadEnv(mode, process.cwd(), 'PORT');

  return {
    root: 'src',
    appType: 'mpa',
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: PORT ? { '/sse': `http://127.0.0.1:${PORT}` } : undefined,
    },
    preview: { proxy: {} },
    build: {
      outDir: '../dist/desktop',
      emptyOutDir: true,
      rolldownOptions: {
        input: [
          resolve('src/index.html'),
          ...Object.values(dashboardType).map((id) => resolve(`src/${id}-dashboard/index.html`)),
        ],
      },
    },
  };
});
