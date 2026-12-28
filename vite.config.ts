import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le dossier dist/ peut être servi depuis n'importe quel sous-dossier.
  base: './',
  oxc: {
    jsx: { runtime: 'automatic', importSource: 'preact' },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
});
