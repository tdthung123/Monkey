import { Eraser } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { t } from '../strings';
import type { TraceConfig } from '../types';
import { Tile, type RunnerProps } from './shared';
import { Follower, strokesOf, type Point } from './strokes';

const SIZE = 640;
/** Font size at which the letter is measured first. */
const MEASURED = 200;
/** In the units of strokes.ts: how wide the paint is, and how far off the line a finger may be. */
const BRUSH = 170;
const REACH = 130;
/** Small hands need this much room even on small letters. */
const LEAST_REACH = 74;
/** How long the arrow at the dot is. */
const ARROW = 120;

/** Draws the letter as big as it fits, centred. Tells where a point of its strokes is. */
function drawLetter(ctx: CanvasRenderingContext2D, text: string) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const font = (size: number) => `800 ${size}px Nunito, sans-serif`;
  ctx.font = font(MEASURED);
  const m = ctx.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = Math.min((SIZE - 100) / w, (SIZE - 100) / h, 3.8);
  ctx.font = font(MEASURED * k);
  const x = (SIZE - w * k) / 2 + m.actualBoundingBoxLeft * k;
  const y = (SIZE - h * k) / 2 + m.actualBoundingBoxAscent * k;
  ctx.fillText(text, x, y);
  const scale = (MEASURED * k) / 1000;
  return { scale, place: ([px, py]: Point): Point => [x + px * scale, y - py * scale] };
}

function layer() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  return canvas.getContext('2d')!;
}

const pathOf = (line: Point[]) => `M${line.map((p) => p.map(Math.round).join(' ')).join('L')}`;

/** trace: write the letter stroke by stroke, from the dot along the arrow. */
export function Trace({ config, onSolved }: RunnerProps<TraceConfig>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const work = useRef<{
    letter: CanvasRenderingContext2D;
    /** The paint, cut to the letter. */
    color: CanvasRenderingContext2D;
    brush: number;
    follower: Follower;
  } | null>(null);
  /** The rest of the stroke to write now, and its number. */
  const [guide, setGuide] = useState<{ line: Point[]; stroke: number } | null>(null);

  /** Counts the times a finger landed away from the dot: then the dot jumps, to be seen. */
  const [astray, setAstray] = useState(0);

  const redraw = () => {
    const ctx = canvas.current?.getContext('2d');
    const w = work.current;
    if (!ctx || !w) return;
    const { color, letter, follower } = w;
    color.globalCompositeOperation = 'source-over';
    color.clearRect(0, 0, SIZE, SIZE);
    if (follower.done) {
      color.fillStyle = '#22a35a';
      color.fillRect(0, 0, SIZE, SIZE);
    } else {
      color.strokeStyle = '#1766c9';
      color.lineWidth = w.brush;
      color.lineCap = color.lineJoin = 'round';
      for (const line of follower.written) color.stroke(new Path2D(pathOf(line)));
    }
    color.globalCompositeOperation = 'destination-in';
    color.drawImage(letter.canvas, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(letter.canvas, 0, 0);
    ctx.drawImage(color.canvas, 0, 0);
    setGuide(follower.done ? null : { line: follower.ahead, stroke: follower.stroke });
  };

  const reset = () => {
    const letter = layer();
    letter.fillStyle = '#d5dbe3';
    const { scale, place } = drawLetter(letter, config.text);
    work.current = {
      letter,
      color: layer(),
      brush: BRUSH * scale,
      follower: new Follower(
        strokesOf(config.text).map((line) => line.map(place)),
        Math.max(LEAST_REACH, REACH * scale),
      ),
    };
    redraw();
  };

  useEffect(() => {
    let alive = true;
    // Measure only once the real font is there.
    void document.fonts
      .load('800 200px Nunito', config.text)
      .catch(() => [])
      .then(() => alive && reset());
    return () => {
      alive = false;
    };
    // `reset` only depends on the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.text]);

  const draw = (e: PointerEvent<HTMLCanvasElement>, starting: boolean) => {
    const follower = work.current?.follower;
    if (!follower || follower.done) return;
    const box = e.currentTarget.getBoundingClientRect();
    const to: Point = [
      ((e.clientX - box.left) / box.width) * SIZE,
      ((e.clientY - box.top) / box.height) * SIZE,
    ];
    if (starting) {
      const { stroke } = follower;
      follower.down(to);
      if (!follower.writing && follower.stroke === stroke) setAstray((n) => n + 1);
    } else follower.move(to);
    redraw();
    if (follower.done) onSolved({ answer: config.text, tries: 1, hintUsed: false });
  };
  const lift = () => work.current?.follower.up();

  return (
    <div className="flex w-full flex-col items-center gap-4 max-sm:gap-3 short:flex-row short:justify-center">
      <div className="relative w-full max-w-[min(26rem,52dvh)] short:max-w-[68dvh]">
        <canvas
          ref={canvas}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={t('runner.traceArea')}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draw(e, true);
          }}
          onPointerMove={(e) => draw(e, false)}
          onPointerUp={lift}
          onPointerCancel={lift}
          className="block aspect-square w-full touch-none rounded-child bg-white shadow-lg shadow-black/10"
        />
        {guide && <Guide {...guide} astray={astray} />}
      </div>
      <Tile
        onClick={() => !work.current?.follower.done && reset()}
        aria-label={t('runner.eraseTrace')}
      >
        <Eraser className="size-8" aria-hidden />
      </Tile>
    </div>
  );
}

/** The dot to start from, with the number of the stroke, and the way to go. */
function Guide({ line, stroke, astray }: { line: Point[]; stroke: number; astray: number }) {
  const [x, y] = line[0];
  // A closed line ends where it starts: only an arrow near the dot shows which way to go.
  const arrow: Point[] = [line[0]];
  for (let i = 1, length = 0; i < line.length && length < ARROW; i++) {
    length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    arrow.push(line[i]);
  }
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      data-guide={stroke + 1}
      data-at={`${Math.round(x)},${Math.round(y)}`}
      className="pointer-events-none absolute inset-0 size-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <defs>
        <marker
          id="trace-arrow"
          viewBox="0 0 10 10"
          refX="4"
          refY="5"
          markerWidth="4"
          orient="auto"
        >
          <path d="M0 0L10 5L0 10Z" fill="#14407f" />
        </marker>
      </defs>
      <path d={pathOf(line)} stroke="#fff" strokeWidth="9" strokeDasharray="1 22" />
      {arrow.length > 3 && (
        <path d={pathOf(arrow)} stroke="#14407f" strokeWidth="11" markerEnd="url(#trace-arrow)" />
      )}
      <circle cx={x} cy={y} r="40" fill="#ffd84d" className="animate-pulse" />
      {astray > 0 && (
        <circle
          key={astray}
          cx={x}
          cy={y}
          r="62"
          stroke="#c2410c"
          strokeWidth="12"
          opacity="0"
          className="origin-center animate-[beckon_600ms_ease-out_2] [transform-box:fill-box]"
        />
      )}
      <circle cx={x} cy={y} r="29" fill="#c2410c" stroke="#fff" strokeWidth="5" />
      <text
        x={x}
        y={y}
        fill="#fff"
        textAnchor="middle"
        dominantBaseline="central"
        className="font-child font-black"
        fontSize="38"
      >
        {stroke + 1}
      </text>
    </svg>
  );
}
