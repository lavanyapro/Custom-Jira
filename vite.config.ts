import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Loads .env / .env.local WITHOUT the VITE_ prefix filter, so these values
  // stay on the dev server and are never bundled into client code.
  const env = loadEnv(mode, process.cwd(), '');
  const jiraBase = env.JIRA_BASE_URL;
  const auth =
    env.JIRA_EMAIL && env.JIRA_API_TOKEN
      ? 'Basic ' + Buffer.from(`${env.JIRA_EMAIL}:${env.JIRA_API_TOKEN}`).toString('base64')
      : undefined;

  return {
    // Relative base so the built site works at https://<user>.github.io/<repo>/
    // (or any sub-path / custom domain) without hard-coding the repo name.
    base: './',
    plugins: [react(), tailwindcss()],
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
    server: {
      // Local development only: `npm run dev` with JIRA_* in .env.local lets the
      // "Live (dev proxy)" source call Jira through this proxy. The token is
      // attached here, server-side, and never reaches the browser.
      proxy: jiraBase
        ? {
            '/jira-api': {
              target: jiraBase,
              changeOrigin: true,
              rewrite: (p) => p.replace(/^\/jira-api/, ''),
              headers: auth ? { Authorization: auth, Accept: 'application/json' } : undefined,
            },
          }
        : undefined,
    },
  };
});
