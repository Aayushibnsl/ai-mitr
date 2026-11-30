import { defineConfig } from 'vite';

/**
 * Builds the content script as a single IIFE.
 *
 * MV3 content scripts injected via `chrome.scripting.executeScript({files})` are
 * classic scripts, not modules, so everything must be inlined into one file
 * with no import statements.
 */
export default defineConfig({
  build: {
    outDir: 'extension-dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/live/content.ts',
      formats: ['iife'],
      name: 'AiMitrGuide',
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: { extend: true },
    },
    minify: false, // a guest script on someone else's page should be auditable
    target: 'chrome116',
  },
});
