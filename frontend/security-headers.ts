// Security headers for the web app (OWASP ASVS V14.4), in one place:
//   - `vite preview` sends them (vite.config.ts), and the E2E suite runs against that build,
//     so a CSP that breaks the app fails CI;
//   - scripts/write-vercel-config.ts writes them into vercel.json for production;
//   - infra/web/security-headers.conf carries the same-origin variant for nginx.
// Plain TypeScript with no imports so Node can run it directly (type stripping, Node >= 22.18).

export interface HeaderOptions {
  /** Origins the SPA calls besides its own, e.g. the API on https://api.example.vn. */
  connectOrigins?: readonly string[];
  /** Origins that serve images and audio, e.g. the media CDN. */
  mediaOrigins?: readonly string[];
  /** Send Strict-Transport-Security (only on HTTPS hosts). */
  hsts?: boolean;
}

/** Turns "https://api.example.vn/api/v1" into "https://api.example.vn"; rejects non-HTTPS. */
export function toOrigin(url: string): string {
  const parsed = new URL(url);
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !local) {
    throw new Error(`Origin must use https: ${url}`);
  }
  return parsed.origin;
}

function sources(base: string, extra: readonly string[] = []): string {
  return [base, ...new Set(extra)].join(' ');
}

export function securityHeaders(options: HeaderOptions = {}): Record<string, string> {
  const connect = options.connectOrigins ?? [];
  const media = options.mediaOrigins ?? [];
  const headers: Record<string, string> = {
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      `img-src ${sources("'self' data: blob:", media)}`,
      `media-src ${sources("'self' blob:", media)}`,
      "font-src 'self'",
      `connect-src ${sources("'self'", connect)}`,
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
  if (options.hsts) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}
