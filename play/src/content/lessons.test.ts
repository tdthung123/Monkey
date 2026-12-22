import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { art } from '../art';
import type { Activity } from '../types';
import clips from './audio.json';
import { FINISHED, LESSONS, PRAISE, TOPICS, TRY_AGAIN } from './lessons';
import { LETTERS, STICKERS } from './vocab';

const CLIPS = clips as Record<string, string>;
const ROUNDS = 200;

function pictures(a: Activity): string[] {
  const found: string[] = [];
  JSON.stringify(a.config, (key, value) => {
    if (/image(_[ab])?_id$/.test(key) && typeof value === 'string') found.push(value);
    return value;
  });
  return found;
}

const unique = (list: unknown[]) => new Set(list).size === list.length;

function problems(a: Activity): string[] {
  const out: string[] = [];
  const bad = (ok: boolean, what: string) => ok || out.push(what);
  bad(Boolean(CLIPS[a.say]), `chưa có tiếng: ${a.say}`);
  for (const id of pictures(a)) art(id); // throws when a picture is missing
  switch (a.type) {
    case 'explore':
      a.config.cards.forEach((c) => bad(Boolean(CLIPS[c.say]), `chưa có tiếng: ${c.say}`));
      break;
    case 'choose_correct': {
      const ids = a.config.options.map((o) => o.id);
      bad(unique(ids) && ids.length >= 2 && ids.length <= 4, `lựa chọn: ${ids}`);
      bad(ids.includes(a.config.correct[0]), `đáp án không có trong lựa chọn: ${ids}`);
      bad(
        unique(a.config.options.map((o) => `${o.image_id}|${o.text}`)),
        `hai lựa chọn giống nhau`,
      );
      break;
    }
    case 'counting':
      bad(a.config.options.includes(a.config.count), 'thiếu số đúng');
      bad(unique(a.config.options) && a.config.options.length === 3, `số: ${a.config.options}`);
      break;
    case 'drag_match':
      bad(a.config.pairs.length >= 3, `chỉ có ${a.config.pairs.length} cặp`);
      bad(unique(a.config.pairs.map((p) => p.id)), 'cặp bị trùng');
      break;
    case 'sorting':
      bad(unique(a.config.items.map((i) => i.id)), 'món bị trùng');
      break;
    case 'memory_flip':
      bad(unique(a.config.pairs.map((p) => p.id)), 'thẻ bị trùng');
      break;
    case 'spot_difference':
      bad(a.config.image_a_id !== a.config.image_b_id, 'hai tranh giống nhau');
      bad(!a.config.image_b_id.includes('undefined'), 'thiếu hình thay thế');
      break;
    case 'jigsaw':
      break;
  }
  return out;
}

describe('lessons', () => {
  it('have unique ids and every topic has some', () => {
    expect(unique(LESSONS.map((l) => l.id))).toBe(true);
    for (const t of TOPICS) expect(LESSONS.some((l) => l.topic === t.id)).toBe(true);
  });

  it.each(LESSONS.map((l) => [l.id, l] as const))(
    '%s: every question is valid, has pictures and a voice clip',
    (_, lesson) => {
      const found = new Set<string>();
      for (let level = 1; level <= lesson.levels; level++) {
        for (let i = 0; i < ROUNDS; i++)
          lesson
            .build(level)
            .flatMap(problems)
            .forEach((p) => found.add(p));
      }
      expect([...found]).toEqual([]);
    },
  );

  it('letters: 29 letters, each one in its word', () => {
    expect(LETTERS).toHaveLength(29);
    const plain = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '')
        .normalize('NFC');
    for (const [letter, , word] of LETTERS) expect(plain(word)).toContain(letter);
  });

  it('icons and app sentences exist', () => {
    for (const id of [...STICKERS, ...LESSONS.map((l) => l.icon), ...TOPICS.map((t) => t.icon)])
      art(id);
    for (const s of [...PRAISE, TRY_AGAIN, FINISHED]) expect(CLIPS[s]).toBeTruthy();
  });

  it('every clip in the list is a real file', () => {
    const dir = join(import.meta.dirname, '../../public/audio');
    for (const file of Object.values(CLIPS)) {
      expect(existsSync(join(dir, file)), file).toBe(true);
      expect(readFileSync(join(dir, file)).length).toBeGreaterThan(500);
    }
  });
});
