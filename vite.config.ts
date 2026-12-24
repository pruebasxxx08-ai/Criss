import { defineConfig } from 'vite';

// `base: './'` deja rutas relativas: la carpeta dist/ funciona en cualquier sitio donde se copie.
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    rollupOptions: mode === 'lab' ? { input: { index: 'index.html', lab: 'lab/index.html' } } : {},
  },
  server: { host: '127.0.0.1' },
}));
