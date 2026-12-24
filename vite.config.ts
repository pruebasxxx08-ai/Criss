import { defineConfig } from 'vite';

// `base: './'` deja rutas relativas: la carpeta dist/ funciona en cualquier sitio donde se copie.
export default defineConfig(({ mode }) => ({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    assetsInlineLimit: 0,
    rollupOptions: mode === 'lab' ? { input: { index: 'index.html', lab: 'lab/index.html' } } : {},
  },
  worker: { format: 'es' },
  server: { host: '127.0.0.1' },
}));
