import { defineConfig } from 'vite';

/** Bundles the live engine for the real-website test harness. */
export default defineConfig({
  build: {
    outDir: 'test-dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/live/engineExports.ts',
      formats: ['es'],
      fileName: () => 'engine.js',
    },
    minify: false,
    target: 'node20',
  },
});
