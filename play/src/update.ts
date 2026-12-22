// Shows a new version of the site by itself: the service worker fetches it in the background,
// then the page reloads as soon as the child is not in the middle of something.

const CHECK_EVERY_MS = 10 * 60 * 1000;

/** A round, a story, a gift or a drawing would be lost by a reload. */
export const isBusy = (hash: string) =>
  /^#\/(play|gift|daily|adult|house\/.|duo\/.|journey\/[^/]+\/story)/.test(hash);

export function keepUpToDate() {
  const workers = navigator.serviceWorker;
  // On the very first visit a worker takes over too, but the page is already the newest.
  let hadWorker = Boolean(workers.controller);
  let ready = false;

  const reloadWhenFree = () => {
    if (!ready || isBusy(window.location.hash)) return;
    ready = false;
    window.location.reload();
  };
  workers.addEventListener('controllerchange', () => {
    ready = hadWorker;
    hadWorker = true;
    reloadWhenFree();
  });
  window.addEventListener('hashchange', reloadWhenFree);

  workers
    .register('sw.js')
    .then((registration) => {
      // Offline: try again later.
      const check = () => void registration.update().catch(() => {});
      // A tab can stay open for days, and an installed app is rarely loaded anew.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, CHECK_EVERY_MS);
    })
    .catch(() => {
      // Without it the site still works, only not offline.
    });
}
