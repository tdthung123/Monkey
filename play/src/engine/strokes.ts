// How each letter and number is written: its strokes, in order, along the middle of the lines of
// the Nunito font (weight 800). 1000 units to the em, y upwards from the baseline.

export type Point = [x: number, y: number];
type Stroke = Point[];

/** A smooth line through the points (Catmull-Rom). */
function curve(...points: Point[]): Stroke {
  const out: Stroke = [points[0]];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2]];
    const e = d ?? c;
    for (let s = 1; s <= 6; s++) {
      const t = s / 6;
      const at = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t * t * t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}
/** A part of an oval; degrees, against the clock. */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): Stroke {
  const steps = Math.ceil(Math.abs(to - from) / 12);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
}
const move = (stroke: Stroke, dx: number): Stroke => stroke.map(([x, y]) => [x + dx, y]);

const HAT: Stroke = [
  [170, 575],
  [283, 725],
  [395, 575],
];
const O = arc(295, 245, 185, 200, 60, 420);
/** The round part of d and q, and of b and p. */
const LEFT_BOWL = arc(295, 245, 185, 200, 35, 325);
const RIGHT_BOWL = arc(315, 245, 185, 200, 145, -145);
const stem = (x: number, from: number, to = 65): Stroke => [
  [x, from],
  [x, to],
];
const U: Stroke[] = [
  [
    [132, 430],
    ...curve([132, 190], [160, 95], [240, 52], [340, 70], [420, 130], [457, 220]),
    [457, 430],
  ],
  stem(457, 430),
];
const A: Stroke[] = [
  [...curve([110, 410], [200, 438], [290, 445], [390, 410], [430, 310]), [430, 65]],
  curve(
    [430, 252],
    [300, 250],
    [180, 225],
    [110, 145],
    [150, 65],
    [240, 45],
    [360, 90],
    [425, 180],
  ),
];
const D: Stroke[] = [LEFT_BOWL, stem(477, 640)];
const E: Stroke[] = [
  [
    [120, 252],
    ...curve(
      [450, 252],
      [435, 360],
      [380, 425],
      [280, 445],
      [180, 420],
      [118, 330],
      [108, 240],
      [130, 130],
      [210, 60],
      [310, 45],
      [390, 58],
      [455, 90],
    ),
  ],
];
const arch: Stroke = [
  ...curve([133, 250], [170, 380], [240, 435], [310, 445], [420, 410], [465, 290]),
  [465, 65],
];

const STROKES: Record<string, Stroke[]> = {
  '0': [arc(300, 352, 187, 302, 90, 450)],
  '1': [
    [
      [150, 540],
      [335, 645],
      [335, 65],
    ],
    [
      [150, 62],
      [508, 62],
    ],
  ],
  '2': [
    [
      ...curve(
        [115, 605],
        [200, 645],
        [300, 655],
        [405, 620],
        [450, 520],
        [400, 385],
        [280, 235],
        [125, 65],
      ),
      [505, 62],
    ],
  ],
  '3': [
    [
      ...curve([105, 610], [200, 648], [300, 655], [410, 610], [450, 520], [410, 415], [310, 362]),
      ...curve(
        [225, 357],
        [340, 352],
        [440, 290],
        [478, 190],
        [430, 95],
        [310, 50],
        [190, 60],
        [100, 100],
      ),
    ],
  ],
  '4': [
    [
      [400, 645],
      [95, 185],
      [530, 185],
    ],
    stem(410, 645),
  ],
  '5': [
    [
      [145, 642],
      [470, 642],
    ],
    [
      [145, 642],
      ...curve(
        [145, 335],
        [230, 378],
        [340, 392],
        [450, 340],
        [492, 225],
        [450, 110],
        [330, 50],
        [200, 60],
        [115, 105],
      ),
    ],
  ],
  '6': [
    curve(
      [500, 612],
      [420, 648],
      [330, 655],
      [210, 600],
      [140, 470],
      [122, 300],
      [170, 120],
      [310, 50],
      [440, 100],
      [490, 225],
      [430, 345],
      [310, 395],
      [205, 340],
      [150, 250],
    ),
  ],
  '7': [
    [
      [100, 642],
      [485, 642],
      [180, 60],
    ],
  ],
  '8': [
    curve(
      [300, 658],
      [170, 615],
      [122, 515],
      [180, 415],
      [300, 362],
      [430, 295],
      [490, 195],
      [430, 90],
      [300, 48],
      [170, 90],
      [110, 195],
      [170, 295],
      [300, 362],
      [420, 415],
      [478, 515],
      [430, 615],
      [300, 658],
    ),
  ],
  '9': [
    [
      ...arc(290, 485, 182, 170, 30, 345),
      ...curve([475, 440], [460, 250], [390, 100], [270, 50], [170, 60], [100, 92]),
    ],
  ],
  a: A,
  ă: [...A, curve([155, 715], [190, 625], [283, 592], [370, 625], [410, 715])],
  â: [...A, HAT],
  b: [stem(133, 640), RIGHT_BOWL],
  c: [
    curve(
      [405, 412],
      [300, 445],
      [190, 420],
      [120, 330],
      [108, 245],
      [120, 160],
      [190, 70],
      [300, 45],
      [405, 75],
    ),
  ],
  d: D,
  đ: [
    ...D,
    [
      [260, 592],
      [595, 592],
    ],
  ],
  e: E,
  ê: [...E, move(HAT, -5)],
  g: [
    arc(295, 258, 185, 190, 35, 325),
    [[482, 430], ...curve([482, 60], [450, -60], [350, -130], [240, -135], [110, -98])],
  ],
  h: [stem(133, 640), arch],
  i: [stem(133, 430), [[133, 655]]],
  k: [
    stem(133, 640),
    [
      [450, 430],
      [265, 250],
      [455, 60],
    ],
  ],
  l: [[[132, 640], ...curve([132, 180], [150, 95], [205, 55], [265, 50])]],
  m: [
    stem(133, 430),
    [...curve([133, 250], [170, 385], [280, 445], [405, 395], [443, 290]), [443, 65]],
    [...curve([443, 250], [485, 385], [595, 445], [720, 395], [757, 290]), [757, 65]],
  ],
  n: [stem(133, 430), arch],
  o: [O],
  ô: [O, move(HAT, 12)],
  ơ: [O, curve([518, 570], [495, 485], [425, 440])],
  p: [stem(133, 430, -120), RIGHT_BOWL],
  q: [LEFT_BOWL, stem(477, 430, -120)],
  r: [stem(133, 430), curve([133, 250], [170, 360], [240, 420], [340, 435])],
  s: [
    curve(
      [400, 415],
      [310, 442],
      [210, 440],
      [125, 400],
      [108, 340],
      [150, 280],
      [250, 248],
      [360, 215],
      [390, 150],
      [340, 70],
      [240, 45],
      [150, 55],
      [95, 85],
    ),
  ],
  t: [
    [[168, 575], ...curve([168, 180], [185, 95], [240, 55], [335, 52])],
    [
      [45, 435],
      [345, 435],
    ],
  ],
  u: U,
  ư: [...U, curve([585, 570], [560, 485], [480, 440])],
  v: [
    [
      [95, 430],
      [268, 65],
      [442, 430],
    ],
  ],
  x: [
    [
      [125, 430],
      [440, 60],
    ],
    [
      [435, 430],
      [122, 60],
    ],
  ],
  y: [
    [
      [95, 430],
      [270, 50],
    ],
    [
      [440, 430],
      [170, -125],
    ],
  ],
};
/** All digits are equally wide: the second one of "10" starts here. */
const DIGIT_WIDTH = 600;

/** The strokes of a letter or a number, one after the other; none when it is not known. */
export function strokesOf(text: string): Stroke[] {
  const strokes = [...text].map((c) => STROKES[c]);
  if (strokes.some((s) => !s)) return [];
  return strokes.flatMap((list, i) => list.map((s) => move(s, i * DIGIT_WIDTH)));
}

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The same line with a point at every `step`. */
export function evenly(line: Stroke, step: number): Stroke {
  const out: Stroke = [line[0]];
  let left = step;
  for (let i = 1; i < line.length; i++) {
    let from = line[i - 1];
    let length = gap(from, line[i]);
    while (length >= left) {
      const k = left / length;
      from = [from[0] + (line[i][0] - from[0]) * k, from[1] + (line[i][1] - from[1]) * k];
      out.push(from);
      length = gap(from, line[i]);
      left = step;
    }
    left -= length;
  }
  if (gap(out[out.length - 1], line[line.length - 1]) > step / 4) out.push(line[line.length - 1]);
  return out;
}

/** Small hands: how much the room beside the line grows with every try, and how far at most. */
const MORE_ROOM = 1.15;
const WIDEST = 1.6;
/** A finger may be off the line for this many times its reach and still go on. */
const SLIP = 2;

/**
 * Follows a finger along the strokes. It must start at the dot and stay near the line. A finger
 * that slips off and soon comes back goes on; one that strays further is lifted and starts again
 * at the dot. What was written stays. Every try that did not finish the stroke gives more room.
 */
export class Follower {
  /** The stroke being written, and how far it got. */
  stroke = 0;
  at = 0;
  private lines: Stroke[];
  private widest: number;
  private last: Point | null = null;
  /** The finger is on the line. */
  private on = false;
  /** How far the finger went since it slipped off the line; null when it was never on it. */
  private slipped: number | null = null;
  /** A stroke ended under this finger: the next one may begin without lifting it. */
  private joining = false;

  /** `reach`: how far from the line the finger may be at first. */
  constructor(
    lines: Stroke[],
    private reach: number,
    private step = 8,
  ) {
    this.widest = reach * WIDEST;
    this.lines = lines.map((l) => evenly(l, step));
  }

  get done() {
    return this.stroke >= this.lines.length;
  }
  /** The finger is where it should be. */
  get writing() {
    return this.on;
  }
  /** Where to go on: the way still ahead in this stroke. */
  get ahead(): Stroke {
    return this.done ? [] : this.lines[this.stroke].slice(this.at);
  }
  get written(): Stroke[] {
    const now = this.done ? [] : [this.lines[this.stroke].slice(0, this.at + 1)];
    return [...this.lines.slice(0, this.stroke), ...(this.at > 0 ? now : [])];
  }

  down(p: Point) {
    this.last = p;
    this.on = false;
    this.slipped = null;
    this.joining = false;
    this.touch(p, 0, true);
  }
  move(p: Point) {
    const from = this.last;
    if (!from) return;
    // A quick finger is seen only here and there: walk the way between.
    const length = gap(from, p);
    const steps = Math.max(1, Math.ceil(length / this.step));
    for (let i = 1; i <= steps; i++) {
      this.touch(
        [from[0] + ((p[0] - from[0]) * i) / steps, from[1] + ((p[1] - from[1]) * i) / steps],
        length / steps,
      );
    }
    this.last = p;
  }
  up() {
    // Not after a finished stroke: there the finger may just be on its way out.
    if (this.last && !this.joining) this.reach = Math.min(this.widest, this.reach * MORE_ROOM);
    this.last = null;
    this.on = false;
  }

  /** `moved`: how far the finger came since the last touch. */
  private touch(p: Point, moved: number, landing = false) {
    if (this.done) return;
    const line = this.lines[this.stroke];
    if (!this.on) {
      if (this.slipped !== null) this.slipped += moved;
      const back = this.slipped !== null && this.slipped <= this.reach * SLIP;
      if (landing || this.joining || back) this.on = gap(p, line[this.at]) <= this.reach;
      if (!this.on) return;
      this.slipped = null;
    }
    this.joining = false;
    let best = this.at;
    const end = Math.min(line.length - 1, this.at + Math.ceil(this.reach / this.step));
    for (let i = this.at + 1; i <= end; i++) if (gap(p, line[i]) <= gap(p, line[best])) best = i;
    this.at = best;
    // Small hands stop a little early.
    if (this.at >= line.length - 1 - Math.floor((this.reach * 0.4) / this.step)) {
      this.stroke++;
      this.at = 0;
      this.on = false;
      this.joining = true;
    } else if (gap(p, line[this.at]) > this.reach) {
      this.on = false;
      this.slipped = 0;
    }
  }
}
