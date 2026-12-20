/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  // same-origin, not no-referrer: no-referrer makes the browser send "Origin: null" on
  // same-origin POSTs, and the refresh endpoint rejects that origin.
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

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
    // `vite preview` serves the production build with the headers the real web server must
    // send (OWASP ASVS V14.4). The E2E suite runs against it in CI, so a CSP that breaks the
    // app fails the build. infra/web/security-headers.conf carries the same values for nginx.
    preview: { port: 4173, headers: SECURITY_HEADERS },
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
