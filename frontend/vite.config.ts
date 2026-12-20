/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // The dev server proxies /api to Django so the refresh cookie (SameSite=Strict,
  // path=/api/v1/auth) stays same-origin in development.
  const apiTarget = env.VITE_DEV_API_PROXY ?? 'http://localhost:8000';
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: false },
        // Uploaded media when the backend stores files locally (no S3/MinIO).
        '/media': { target: apiTarget, changeOrigin: false },
      },
    },
    preview: { port: 4173 },
    // Main chunk = React + router + query + i18n + public pages (~180 kB gzip); signed-in
    // areas and auth forms are split per route (see src/app/routes.tsx).
    build: { sourcemap: true, chunkSizeWarningLimit: 600 },
    test: {
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      restoreMocks: true,
      // e2e/ runs in real browsers with Playwright (npx playwright test), not in jsdom.
      exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    },
  };
});
