// Serves and builds the React manager used by the desktop app.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/overlay-manager',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../../dist/desktop',
    emptyOutDir: true,
  },
});
