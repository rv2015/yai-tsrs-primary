import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "preview" packs everything into one HTML file that runs on sample data with no server.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'preview' ? [viteSingleFile()] : [])],
  // `npm run dev:ui` hot-reloads the pages and uses the API from `npm run dev`.
  server: { proxy: { '/api': 'http://localhost:5180' } },
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist', chunkSizeWarningLimit: 1200 },
}));
