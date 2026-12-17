import { describe, expect, it } from 'vitest';

import en from './en.json';
import vi from './vi.json';

/** Keys without the plural suffix, so "x_one"/"x_other" count as "x". */
function keys(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value))
    return [`${prefix}[${value.length}]`, ...value.flatMap((v, i) => keys(v, `${prefix}[${i}]`))];
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      keys(child, `${prefix}.${key.replace(/_(one|other)$/, '')}`),
    );
  }
  return [prefix];
}

describe('translations', () => {
  it('vi and en have the same keys and list lengths', () => {
    expect(new Set(keys(en))).toEqual(new Set(keys(vi)));
  });

  it('every English plural has both forms', () => {
    const flat = JSON.stringify(en);
    for (const match of flat.matchAll(/"(\w+)_one"/g)) {
      expect(flat).toContain(`"${match[1]}_other"`);
    }
  });
});
