// Configures the traffic overlay when Vite serves or builds browser assets.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/traffic-dashboard',
  base: '/traffic-dashboard/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../../dist/desktop/traffic-dashboard',
    emptyOutDir: true,
  },
});
