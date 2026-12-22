import { useSyncExternalStore } from 'react';

// Putting the site on the home screen, in whatever way this browser has for it.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}
/**
 * `ready`: the browser can ask by itself. `inside`: opened within Zalo, Facebook..., which can
 * neither install nor keep progress reliably.
 */
export type Install = 'installed' | 'ready' | 'inside' | 'ios' | 'android' | 'other';

export function kindOf(ua: string, touchMac: boolean): Install {
  if (/Zalo|FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly/i.test(ua)) return 'inside';
  if (/iPhone|iPad|iPod/.test(ua) || touchMac) return 'ios';
  return /Android/.test(ua) ? 'android' : 'other';
}

let event: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((fn) => fn());

/** The browser offers it once, soon after loading: listen from the start. */
export function listenForInstall() {
  installed = matchMedia('(display-mode: standalone)').matches;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    event = e as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    event = null;
    changed();
  });
}

const state = (): Install =>
  installed
    ? 'installed'
    : event
      ? 'ready'
      : // An iPad says it is a Mac, but a Mac has no touch screen.
        kindOf(navigator.userAgent, /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

export const useInstall = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, state);

export function install() {
  const asked = event;
  event = null;
  void asked?.prompt().catch(() => {});
  changed();
}
