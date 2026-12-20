import { describe, expect, it } from 'vitest';
import { securityHeaders } from '../../security-headers.ts';
import { buildVercelConfig } from '../write-vercel-config.ts';

function headerMap(config: ReturnType<typeof buildVercelConfig>) {
  return Object.fromEntries(config.headers[0].headers.map((h) => [h.key, h.value]));
}

describe('buildVercelConfig', () => {
  it('allows the API and media origins in the CSP and adds HSTS', () => {
    const config = buildVercelConfig({
      apiBaseUrl: 'https://api.example.vn/api/v1',
      mediaOrigins: 'https://cdn.example.vn, https://cdn.example.vn',
      deployEnv: 'production',
    });
    const headers = headerMap(config);
    const csp = headers['Content-Security-Policy'];
    expect(csp).toContain("connect-src 'self' https://api.example.vn;");
    expect(csp).toContain("img-src 'self' data: blob: https://cdn.example.vn;");
    expect(csp).toContain("media-src 'self' blob: https://cdn.example.vn;");
    expect(csp).toContain("script-src 'self';");
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=31536000/);
    expect(headers['X-Robots-Tag']).toBeUndefined();
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
  });

  it('keeps connect-src self for a same-origin API and blocks indexing on staging', () => {
    const headers = headerMap(
      buildVercelConfig({ apiBaseUrl: '/api/v1', mediaOrigins: '', deployEnv: 'staging' }),
    );
    expect(headers['Content-Security-Policy']).toContain("connect-src 'self';");
    expect(headers['X-Robots-Tag']).toBe('noindex, nofollow');
  });

  it('refuses plain-http origins and unknown environments', () => {
    expect(() =>
      buildVercelConfig({
        apiBaseUrl: 'http://api.example.vn/api/v1',
        mediaOrigins: '',
        deployEnv: 'production',
      }),
    ).toThrow(/https/);
    expect(() =>
      buildVercelConfig({ apiBaseUrl: '/api/v1', mediaOrigins: '', deployEnv: 'dev' }),
    ).toThrow(/DEPLOY_ENV/);
  });

  it('matches the headers the E2E suite runs against apart from the extra origins', () => {
    const base = securityHeaders();
    const headers = headerMap(
      buildVercelConfig({ apiBaseUrl: '/api/v1', mediaOrigins: '', deployEnv: 'production' }),
    );
    for (const [key, value] of Object.entries(base)) expect(headers[key]).toBe(value);
  });
});
