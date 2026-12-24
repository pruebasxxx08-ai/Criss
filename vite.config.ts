import { defineConfig } from 'vite';

// La página publicada vive en un marco aislado: una hoja de estilos con `crossorigin` podría no cargar ahí.
const sinCruce = { name: 'sin-crossorigin', enforce: 'post' as const, transformIndexHtml: (html: string) => html.replace(/ crossorigin(?=[ >])/g, '') };

// `base: './'` deja rutas relativas: la carpeta dist/ funciona en cualquier sitio donde se copie.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [sinCruce],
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
