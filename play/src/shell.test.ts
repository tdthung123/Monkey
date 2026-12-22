import { describe, expect, it } from 'vitest';

import { kindOf } from './install';
import { hasMusic } from './music';

it('music only where the child looks around', () => {
  for (const h of ['', '#/', '#/topic/math', '#/levels/memory', '#/house', '#/duo', '#/who'])
    expect(hasMusic(h), h).toBe(true);
  for (const h of ['#/play/farm/1', '#/house/piano', '#/duo/memory', '#/journey/hue', '#/adult'])
    expect(hasMusic(h), h).toBe(false);
});

describe('how to install', () => {
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1', 'ios'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Zalo iOS/550', 'inside'],
    ['Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36 [FB_IAB/FB4A]', 'inside'],
    ['Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36', 'android'],
    ['Mozilla/5.0 (Windows NT 10.0) Chrome/130', 'other'],
  ])('%s', (ua, kind) => expect(kindOf(ua, false)).toBe(kind));
  it('an iPad that says it is a Mac', () => expect(kindOf('Macintosh', true)).toBe('ios'));
});
