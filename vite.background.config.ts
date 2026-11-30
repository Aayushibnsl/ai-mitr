import { defineConfig } from 'vite';

/** Builds the MV3 service worker as an ES module (manifest declares type: module). */
export default defineConfig({
  build: {
    outDir: 'extension-dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/live/background.ts',
      formats: ['es'],
      fileName: () => 'background.js',
    },
    minify: false,
    target: 'chrome116',
  },
});
