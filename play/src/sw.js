/* Service worker: keeps the whole site on the device so it opens without a network.
 * vite.config.ts fills in the file list and version at build time. */
const FILES = __FILES__;
const CACHE = 'mina-__VERSION__';
/** Versions up to 22 December 2026. Their pages do not know how to reload themselves. */
const FIRST_CACHES = 'be-vui-hoc-';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Other sites of the same account share this origin: only remove our own old versions.
      const old = (await caches.keys()).filter(
        (k) => (k.startsWith('mina-') || k.startsWith(FIRST_CACHES)) && k !== CACHE,
      );
      await Promise.all(old.map((k) => caches.delete(k)));
      await self.clients.claim();
      if (!old.some((k) => k.startsWith(FIRST_CACHES))) return;
      // Not awaited: the pages load through this worker, which must be active first.
      for (const page of await self.clients.matchAll({ type: 'window' }))
        page.navigate(self.registration.scope).catch(() => {});
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    // Newest page when online, saved page when not. GitHub Pages lets browsers keep a page for
    // ten minutes without asking; "no-cache" asks every time.
    event.respondWith(
      fetch(request.url, { cache: 'no-cache', redirect: 'manual' }).catch(() => caches.match('./')),
    );
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
});
