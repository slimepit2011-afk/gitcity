import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createScannerMiddleware } from './server/scanner.ts';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'git-city-scanner-api',
      configureServer(server) {
        server.middlewares.use(createScannerMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createScannerMiddleware());
      },
    },
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/react')) return 'react';
        },
      },
    },
  },
});
