import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        'solar-system': resolve(__dirname, 'solar-system.html'),
      },
    },
  },
});
