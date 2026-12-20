// Writes vercel.json for a production or staging deployment of the SPA.
//
//   VITE_API_BASE_URL=https://api.example.vn/api/v1 \
//   MEDIA_ORIGINS=https://cdn.example.vn \
//   DEPLOY_ENV=production \
//   node scripts/write-vercel-config.ts
//
// The API runs on its own sub-domain of the same site (docs/09): the browser calls it
// directly, so children's data goes straight to the server in Vietnam and never passes
// through Vercel. The CSP therefore needs the API origin in connect-src and the media CDN
// in img-src / media-src; both come from the environment, never from the source code.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { securityHeaders, toOrigin } from '../security-headers.ts';

export interface VercelConfigInput {
  apiBaseUrl: string;
  mediaOrigins: string;
  deployEnv: string;
}

function list(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildVercelConfig(input: VercelConfigInput) {
  if (!['production', 'staging'].includes(input.deployEnv)) {
    throw new Error('DEPLOY_ENV must be "production" or "staging".');
  }
  if (!input.apiBaseUrl) throw new Error('VITE_API_BASE_URL is required.');
  // A relative base (e.g. /api/v1) means the API is served from the same origin.
  const connectOrigins = input.apiBaseUrl.startsWith('/') ? [] : [toOrigin(input.apiBaseUrl)];
  const mediaOrigins = list(input.mediaOrigins).map(toOrigin);
  const headers = securityHeaders({ connectOrigins, mediaOrigins, hsts: true });
  if (input.deployEnv === 'staging') headers['X-Robots-Tag'] = 'noindex, nofollow';

  return {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    buildCommand: 'npm run build',
    outputDirectory: 'dist',
    cleanUrls: false,
    trailingSlash: false,
    // Static files win over rewrites on Vercel, so every other path is a client-side route.
    rewrites: [{ source: '/(.*)', destination: '/index.html' }],
    headers: [
      {
        source: '/(.*)',
        headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
      },
      {
        // Vite fingerprints everything under /assets, so it can be cached forever.
        source: '/assets/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/index.html',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = buildVercelConfig({
    apiBaseUrl: process.env.VITE_API_BASE_URL ?? '',
    mediaOrigins: process.env.MEDIA_ORIGINS ?? '',
    deployEnv: process.env.DEPLOY_ENV ?? '',
  });
  const target = new URL('../vercel.json', import.meta.url);
  writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`);
  process.stdout.write(`Wrote ${fileURLToPath(target)}\n`);
}
