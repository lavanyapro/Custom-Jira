import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works at https://<user>.github.io/<repo>/ without
  // hard-coding the repository name. Routing uses the URL hash, so no 404 tricks are needed.
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 },
});
