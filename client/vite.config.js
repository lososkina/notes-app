import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API всегда запрашивается по относительному пути /api.
// В dev-режиме проксируем его на локальный бэкенд, в проде — на api внутри docker-сети (nginx).
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5173,
  },
});
