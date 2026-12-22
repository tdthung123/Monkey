import { expect, it } from 'vitest';

import { isBusy } from './update';

it('a new version waits while the child is in the middle of something', () => {
  for (const hash of ['#/play/farm/1', '#/journey/hue/story', '#/gift', '#/house/drawing'])
    expect(isBusy(hash), hash).toBe(true);
  for (const hash of ['', '#/', '#/topic/math', '#/journey', '#/journey/hue', '#/house', '#/adult'])
    expect(isBusy(hash), hash).toBe(false);
});
