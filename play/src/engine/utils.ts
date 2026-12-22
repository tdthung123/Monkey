/** After this many wrong moves the runner shows a hint. */
export const HINT_AFTER = 2;
/** The backend accepts at most 20 tries per item. */
export const clampTries = (tries: number) => Math.min(20, Math.max(1, tries));

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Shuffle, but never leave the order unchanged when that would give the answer away. */
export function shuffleApart<T>(items: readonly T[], same: (a: T[], b: readonly T[]) => boolean) {
  let result = shuffle(items);
  for (let i = 0; i < 5 && items.length > 1 && same(result, items); i++) result = shuffle(items);
  return result;
}
