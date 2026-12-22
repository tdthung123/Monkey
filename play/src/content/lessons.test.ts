import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { art, COLORS } from '../art';
import { strokesOf } from '../engine/strokes';
import type { Activity } from '../types';
import clips from './audio.json';
import { ANIMALS } from '../profiles';
import { allSeasons } from '../season';
import { ageOf, AGES, listedIds, nextLesson, suggestions } from './ages';
import { dailySentences, FACTS, QUESTS } from './daily';
import {
  ACT_ROUNDS,
  ACTS,
  DRAW_IDEAS,
  DUO_GAMES,
  duoSentences,
  HANDS,
  isNear,
  LAST_MOVE,
  LIKES,
  MOVES,
  PARENT,
  pullOf,
  SPOTS,
  winner,
} from './duo';
import { gardenSentences, SEEDS } from './garden';
import { HOUSE_ITEMS, TOYS } from './house';
import {
  FINISHED,
  GIFT,
  HOUSE_HELLO,
  LESSONS,
  PRAISE,
  THANKS,
  TOO_FEW,
  TOO_MANY,
  TOPICS,
  TRY_AGAIN,
} from './lessons';
import { ENDING, INTRO, sentences, stopOf, STOPS } from './journey';
import { LETTERS, STICKERS } from './vocab';

const CLIPS = clips as Record<string, string>;
const ROUNDS = 200;

function pictures(a: Activity): string[] {
  const found: string[] = [];
  JSON.stringify(a.config, (key, value) => {
    if (/image(_[ab])?_id$|^(hero|goal|food)$/.test(key) && typeof value === 'string')
      found.push(value);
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
    case 'balloons':
    case 'peekaboo':
    case 'catch': {
      const ids = a.config.others.map((o) => o.id);
      bad(ids.length >= 2 && unique(ids), `hình khác: ${ids}`);
      bad(!ids.includes(a.config.target.id), 'hình đúng nằm trong nhóm sai');
      break;
    }
    case 'trace':
      bad(strokesOf(a.config.text).length > 0, `chưa có nét: ${a.config.text}`);
      break;
    case 'feed':
      bad(a.config.available > a.config.count, 'thiếu đồ ăn');
      break;
    case 'dots':
      a.config.points.forEach(([x1, y1], i) =>
        a.config.points.slice(i + 1).forEach(([x2, y2]) => {
          // The dots are 44px wide in a square of at least 300px.
          bad(Math.hypot(x1 - x2, y1 - y2) >= 14, `hai điểm quá gần: ${x1},${y1} ${x2},${y2}`);
        }),
      );
      break;
    case 'paint':
      a.config.palette.forEach((c) =>
        bad(
          a.config.regions.some((r) => r.color === c),
          `màu không dùng: ${c}`,
        ),
      );
      break;
    case 'maze': {
      const { size, open } = a.config;
      const step: Record<string, number> = { u: -size, d: size, l: -1, r: 1 };
      const seen = new Set([0]);
      for (const cell of seen) for (const way of open[cell]) seen.add(cell + step[way]);
      bad(seen.size === size * size && open.length === size * size, 'mê cung bị tắc');
      break;
    }
    case 'simon':
      a.config.image_ids.forEach(art);
      bad(unique(a.config.image_ids) && a.config.image_ids.length === 4, 'hình bị trùng');
      break;
    case 'vanish':
      [...a.config.image_ids, ...a.config.options].forEach(art);
      bad(
        a.config.options.filter((o) => a.config.image_ids.includes(o)).join() === a.config.missing,
        'chỉ một lựa chọn được từng có mặt',
      );
      bad(a.config.options.length === 3, 'thiếu lựa chọn');
      break;
    case 'order':
      bad(unique(a.config.sizes), 'hai cỡ bằng nhau');
      break;
    case 'breathe':
      for (const s of [a.config.breatheIn, a.config.breatheOut]) bad(Boolean(CLIPS[s]), s);
      break;
    case 'rhyme':
      a.config.lines.forEach((l) => bad(Boolean(CLIPS[l]), `chưa có tiếng: ${l}`));
      break;
    case 'run':
      [a.config.food, ...a.config.stones, ...a.config.trees].forEach(art);
      break;
    case 'rhythm': {
      a.config.drums.forEach(art);
      const pitches = new Set(a.config.tune.map(([hz]) => hz));
      bad(pitches.size >= a.config.drums.length, 'có trống không bao giờ được gõ');
      break;
    }
    case 'fish': {
      const all = [a.config.target, ...a.config.others];
      bad(unique(all.map((k) => k.id)) && all.length >= 3, 'cá bị trùng');
      all.forEach((k) => bad(k.color in COLORS, `màu lạ: ${k.color}`));
      break;
    }
    case 'cook':
      [a.config.dish, ...a.config.shelf].forEach(art);
      bad(unique(a.config.shelf), 'món bị trùng');
      a.config.recipe.forEach((i) => bad(a.config.shelf.includes(i), `thiếu ${i}`));
      bad(a.config.shelf.length > a.config.recipe.length, 'không có gì để chọn');
      break;
    case 'dress': {
      const worn = a.config.closet.filter((w) => a.config.right.includes(w.icon));
      [a.config.sky, ...a.config.closet.map((w) => w.icon)].forEach(art);
      bad(worn.length === a.config.right.length, 'thiếu đồ đúng');
      bad(unique(worn.map((w) => w.place)), 'hai món cùng một chỗ');
      bad(unique(a.config.closet.map((w) => w.icon)), 'đồ bị trùng');
      break;
    }
    case 'stack':
    case 'o_an_quan':
    case 'jigsaw':
      break;
  }
  return out;
}

const vietnam = LESSONS.filter((l) => l.topic === 'vietnam');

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
    const things = [...LESSONS, ...TOPICS, ...HOUSE_ITEMS, ...Object.values(TOYS)];
    for (const id of [...STICKERS, ...things.map((x) => x.icon)]) art(id);
    expect(unique(STICKERS)).toBe(true);
    for (const s of [
      ...PRAISE,
      TRY_AGAIN,
      TOO_MANY,
      TOO_FEW,
      FINISHED,
      GIFT,
      HOUSE_HELLO,
      THANKS,
    ]) {
      expect(CLIPS[s], s).toBeTruthy();
    }
  });

  it('journey: every page and stop has its pictures, voice and games', () => {
    for (const s of sentences()) expect(CLIPS[s], s).toBeTruthy();
    const pages = [...INTRO, ENDING, ...STOPS.flatMap((s) => s.story)];
    for (const page of pages) {
      art(`scene:${page.scene}`);
      for (const [who] of page.actors) if (!/^(ba|mina)/.test(who)) art(who);
    }
    for (const stop of STOPS) {
      art(`scene:${stop.id}`);
      art(stop.souvenir.icon);
      stop.hiding.forEach(([icon]) => art(icon));
      for (const id of stop.lessons)
        expect(
          LESSONS.some((l) => l.id === id),
          id,
        ).toBe(true);
    }
    expect(unique(STOPS.map((s) => s.souvenir.icon))).toBe(true);
    // A game of the journey that no stop shows could never be found.
    for (const l of LESSONS) if (l.topic === 'vietnam') expect(stopOf(l.id), l.id).toBeTruthy();
  });

  it('ages: the lists name real lessons, and every age gets something of every kind', () => {
    const ids = LESSONS.map((l) => l.id);
    for (const id of listedIds()) expect(ids, id).toContain(id);
    expect(unique(listedIds())).toBe(true);
    for (const age of AGES) {
      const first = suggestions(age, () => 0).slice(0, 8);
      expect(first.every((l) => ageOf(l) === age)).toBe(true);
      expect(new Set(first.map((l) => l.topic)).size).toBeGreaterThan(2);
    }
    // At three: the first level is enough for now, the higher ones come at the very end.
    const memory = LESSONS.find((l) => l.id === 'memory')!;
    const order = suggestions(3, (l) => (l === memory ? 1 : 0));
    expect(order.indexOf(memory)).toBeGreaterThan(order.length / 2);
    expect(suggestions(3, (l) => l.levels)).toEqual([]);
    expect(suggestions(null, () => 0)).toHaveLength(ids.length - vietnam.length);
  });

  it('after a lesson comes another one that is not finished, of its topic first', () => {
    const farm = LESSONS.find((l) => l.id === 'farm')!;
    const played =
      (done: (id: string, topic: string) => boolean) => (l: (typeof LESSONS)[number]) =>
        done(l.id, l.topic) ? l.levels : 0;
    for (const age of [null, ...AGES]) {
      const next = nextLesson(farm, age, () => 0)!;
      expect(next.topic).toBe('world');
      expect(next.id).not.toBe('farm');
      expect(
        nextLesson(
          farm,
          age,
          played((_, topic) => topic === 'world'),
        )!.topic,
      ).not.toBe('world');
      expect(
        nextLesson(
          farm,
          age,
          played(() => true),
        ),
      ).toBeUndefined();
    }
  });

  it('daily tasks, holidays and children: pictures and voice', () => {
    for (const [seed] of SEEDS) art(seed);
    for (const s of [
      ...dailySentences(),
      ...duoSentences(),
      ...gardenSentences(),
      ...allSeasons().map((x) => x.hello),
    ])
      expect(CLIPS[s], s).toBeTruthy();
    for (const q of QUESTS) art(q.icon);
    for (const [icon] of FACTS) art(icon);
    for (const x of allSeasons())
      for (const id of [x.prop, ...x.falling, ...(x.hat ? [x.hat] : [])]) art(id);
    for (const id of [...ANIMALS, PARENT, ...DUO_GAMES.map((g) => g.icon)]) art(id);
  });

  it('games with a grown-up: pictures, and a fair chance for the child', () => {
    for (const id of [
      ...ACTS.map(([icon]) => icon),
      ...LIKES.flatMap((l) => l.options),
      ...[...MOVES, LAST_MOVE].map(([icon]) => icon),
      ...SPOTS,
      ...HANDS.map((h) => h.icon),
    ])
      art(id);
    expect(unique(ACTS.map(([icon]) => icon)) && ACTS.length > ACT_ROUNDS).toBe(true);
    for (const l of LIKES) expect(unique(l.options) && l.options.length === 4).toBe(true);
    for (const steps of DRAW_IDEAS)
      steps.forEach((s, i) => expect(s).toContain(i % 2 ? 'Bố mẹ' : 'Bé'));
    // Rock beats scissors, scissors beat paper, paper beats rock; the same for both.
    expect([winner(0, 1), winner(1, 2), winner(2, 0)]).toEqual([0, 0, 0]);
    expect([winner(1, 0), winner(2, 1), winner(0, 2)]).toEqual([1, 1, 1]);
    expect(winner(1, 1)).toBeNull();
    // No single place is near all others, and rows do not wrap around.
    expect(isNear(3, 4)).toBe(false);
    for (let i = 0; i < SPOTS.length; i++)
      expect(SPOTS.filter((_, j) => !isNear(i, j)).length).toBeGreaterThan(2);
    // Three taps of a child hold against six of a grown-up.
    expect(3 * pullOf(0, 0)).toBeGreaterThan(6 * pullOf(1, 0));
    expect(3 * pullOf(0, 0)).toBeLessThan(8 * pullOf(1, 0));
  });

  it('every picture named in a page exists', () => {
    const dir = join(import.meta.dirname, '..');
    const files = [...readdirSync(dir), ...readdirSync(join(dir, 'duo')).map((f) => `duo/${f}`)];
    for (const file of files.filter((f) => f.endsWith('.tsx')))
      for (const [, id] of readFileSync(join(dir, file), 'utf8').matchAll(
        /<Picture\s[^>]*?\bid="([^"]+)"/g,
      ))
        art(id);
  });

  it('every clip in the list is a real file', () => {
    const dir = join(import.meta.dirname, '../../public/audio');
    for (const file of Object.values(CLIPS)) {
      expect(existsSync(join(dir, file)), file).toBe(true);
      expect(readFileSync(join(dir, file)).length).toBeGreaterThan(500);
    }
  });
});
