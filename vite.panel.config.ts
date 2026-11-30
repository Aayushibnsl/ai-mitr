import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Builds the extension side panel (panel.html + its React bundle). */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    outDir: 'extension-dist',
    emptyOutDir: false,
    target: 'chrome116',
    rollupOptions: {
      input: { panel: 'panel.html' },
      output: {
        entryFileNames: 'panel.js',
        chunkFileNames: 'panel-[name].js',
        assetFileNames: 'panel-[name][extname]',
      },
    },
  },
});
