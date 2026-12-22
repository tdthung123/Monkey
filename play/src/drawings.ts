import { useEffect, useState } from 'react';

// The children's drawings, kept in this browser (IndexedDB, because pictures are too big for
// localStorage). Nothing is uploaded.
export interface Drawing {
  id: string;
  child: string;
  /** PNG or WebP as a data URL. */
  image: string;
}

export const MAX_DRAWINGS = 24;
const STORE = 'drawings';
let opening: Promise<IDBDatabase> | null = null;
const listeners = new Set<() => void>();

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('be-vui-hoc', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('child', 'child');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  opening.catch(() => (opening = null));
  return opening;
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const change = db.transaction(STORE, mode);
    const request = work(change.objectStore(STORE));
    change.oncomplete = () => resolve(request.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}

const all = (child: string) => run<Drawing[]>('readonly', (s) => s.index('child').getAll(child));
const changed = () => listeners.forEach((fn) => fn());

export async function addDrawing(child: string, image: string): Promise<string> {
  const id = `${Date.now()}`;
  await run('readwrite', (s) => s.add({ id, child, image }));
  changed();
  return id;
}
export async function removeDrawing(id: string) {
  await run('readwrite', (s) => s.delete(id));
  changed();
}
export async function removeDrawingsOf(child: string) {
  for (const d of await all(child)) await run('readwrite', (s) => s.delete(d.id));
  changed();
}

/** Newest first; `null` while loading, empty where the browser keeps nothing. */
export function useDrawings(child: string): Drawing[] | null {
  const [list, setList] = useState<Drawing[] | null>(null);
  useEffect(() => {
    let here = true;
    const load = () =>
      all(child)
        .then((d) => here && setList(d.sort((a, b) => Number(b.id) - Number(a.id))))
        .catch(() => here && setList([]));
    void load();
    listeners.add(load);
    return () => {
      here = false;
      listeners.delete(load);
    };
  }, [child]);
  return list;
}
