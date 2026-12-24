import { defineConfig } from 'vitest/config';

// Pruebas de las piezas internas. Las de la app entera están en tests/e2e.
export default defineConfig({ oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } }, test: { include: ['tests/unidad/**/*.test.ts'], environment: 'node' } });
