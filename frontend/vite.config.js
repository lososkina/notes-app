import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Приложение полностью статическое: данные и «API» живут в браузере.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
  server: {
    port: 5173,
  },
  preview: {
    port: 5173,
  },
});
