import { useSyncExternalStore } from 'react';

// Hash routes, because GitHub Pages only serves files: "#/play/farm/1".
export const paths = {
  home: '#/',
  topic: (id: string) => `#/topic/${id}`,
  levels: (id: string) => `#/levels/${id}`,
  play: (id: string, level: number) => `#/play/${id}/${level}`,
  stickers: '#/stickers',
  journey: '#/journey',
  stop: (id: string) => `#/journey/${id}`,
  story: (id: string) => `#/journey/${id}/story`,
  house: '#/house',
  toy: (id: string) => `#/house/${id}`,
  gift: '#/gift',
  adult: '#/adult',
  /** Straight to where a saved file can be opened. */
  restore: '#/adult/restore',
  lessons: '#/lessons',
  about: '#/about',
  garden: '#/garden',
  who: '#/who',
  daily: '#/daily',
  duo: '#/duo',
  duoGame: (id: string) => `#/duo/${id}`,
};

const subscribe = (fn: () => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};

export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}
