import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const API_PORT = Number(process.env.DASHBOARD_API_PORT ?? 4000);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Loopback only: the page is not reachable from other machines.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    open: true,
    // The page calls /api on its own origin; Vite forwards it to the local API,
    // so the browser never needs CORS and never talks to AWS directly.
    proxy: {
      '/api': { target: `http://127.0.0.1:${API_PORT}`, changeOrigin: true },
    },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    sourcemap: false,
    rollupOptions: { output: { manualChunks: { charts: ['recharts'] } } },
  },
});
