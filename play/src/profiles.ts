import { useSyncExternalStore } from 'react';

import { isAge, type Age } from './content/ages';

// Which children play on this device. Like everything else, this never leaves it.
const KEY = 'be-vui-hoc.profiles';
/** The first child keeps the progress saved before there were profiles. */
export const FIRST = 'v1';
export const MAX_CHILDREN = 8;
/** What a child can choose to be. */
export const ANIMALS = [
  'cat-face',
  'dog-face',
  'rabbit-face',
  'bear',
  'panda',
  'fox',
  'koala',
  'lion',
  'frog',
  'penguin',
  'unicorn',
  'owl',
];

export interface Child {
  id: string;
  /** Empty until chosen. */
  animal: string;
  /** Typed by a grown-up; may stay empty. */
  name: string;
  /** The grown-up who looks after this child, e.g. "Mẹ Lan"; may stay empty. */
  parent: string;
  /** To suggest what fits; `null` when nobody said. */
  age: Age | null;
}
export interface Children {
  current: string;
  list: Child[];
}

export const progressKey = (id: string) => (id === FIRST ? 'be-vui-hoc.v1' : `be-vui-hoc.p.${id}`);

/** What a grown-up sets for one child, each saved on its own. */
export const SETTINGS = ['rest', 'music', 'lock', 'backup'] as const;
export const settingKey = (what: (typeof SETTINGS)[number], id: string) =>
  `be-vui-hoc.${what}.${id}`;

export function parseChildren(raw: string | null): Children {
  const first: Children = {
    current: FIRST,
    list: [{ id: FIRST, animal: '', name: '', parent: '', age: null }],
  };
  try {
    const value = JSON.parse(raw ?? '') as Partial<Children> | null;
    const list = (Array.isArray(value?.list) ? value.list : [])
      .filter((c) => typeof c?.id === 'string')
      .map((c) => ({
        id: c.id,
        animal: String(c.animal ?? ''),
        name: String(c.name ?? ''),
        parent: String(c.parent ?? ''),
        age: isAge(c.age) ? c.age : null,
      }));
    if (!list.length) return first;
    const current = list.find((c) => c.id === value?.current) ?? list[0];
    return { current: current.id, list };
  } catch {
    return first;
  }
}

function read(): Children {
  try {
    return parseChildren(localStorage.getItem(KEY));
  } catch {
    return parseChildren(null);
  }
}

let state = read();
const listeners = new Set<() => void>();

function save(next: Children) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing: lasts until the page is closed.
  }
  listeners.forEach((fn) => fn());
}

if (typeof window !== 'undefined') {
  // Another tab changed the list. Who plays in this tab stays as it is, if still there.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    const next = read();
    if (next.list.some((c) => c.id === state.current)) state = { ...next, current: state.current };
    else return window.location.reload();
    listeners.forEach((fn) => fn());
  });
}

export const children = () => state;
export const onChildren = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useChildren = () => useSyncExternalStore(onChildren, () => state);
export const currentChild = (c: Children) => c.list.find((x) => x.id === c.current)!;
export const faceOf = (c: Child) => c.animal || 'child';

export const selectChild = (id: string) => save({ ...state, current: id });
function newId(): string {
  let n = Date.now();
  while (state.list.some((c) => c.id === n.toString(36))) n++;
  return n.toString(36);
}
export function addChild(animal: string, age: Age | null = null, name = ''): string {
  const id = newId();
  save({ current: id, list: [...state.list, { id, animal, name, parent: '', age }] });
  return id;
}
/** Another child, while the current one goes on playing. */
export function addAside(child: Omit<Child, 'id'>): string {
  const id = newId();
  save({ ...state, list: [...state.list, { ...child, id }] });
  return id;
}
export const changeChild = (id: string, change: Partial<Omit<Child, 'id'>>) =>
  save({ ...state, list: state.list.map((c) => (c.id === id ? { ...c, ...change } : c)) });
/** The last child cannot be removed. */
export function dropChild(id: string) {
  const list = state.list.filter((c) => c.id !== id);
  if (list.length) save({ current: state.current === id ? list[0].id : state.current, list });
}
