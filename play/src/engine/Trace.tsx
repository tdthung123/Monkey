import { Eraser } from 'lucide-react';
import { useEffect, useRef, type PointerEvent } from 'react';

import { t } from '../strings';
import type { TraceConfig } from '../types';
import { Tile, type RunnerProps } from './shared';

const SIZE = 640;
const BRUSH = 92;
/** Share of the letter that must be painted: small hands miss the edges. */
const ENOUGH = 0.9;
const STEP = 12;

/** Draws the letter as big as it fits, centred. */
function drawLetter(ctx: CanvasRenderingContext2D, text: string) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const font = (size: number) => `800 ${size}px Nunito, sans-serif`;
  ctx.font = font(200);
  const m = ctx.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const k = Math.min((SIZE - 100) / w, (SIZE - 100) / h, 3.8);
  ctx.font = font(200 * k);
  ctx.fillText(
    text,
    (SIZE - w * k) / 2 + m.actualBoundingBoxLeft * k,
    (SIZE - h * k) / 2 + m.actualBoundingBoxAscent * k,
  );
}

function layer() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  return canvas.getContext('2d', { willReadFrequently: true })!;
}

/** trace: paint over the letter with a finger. Paint only sticks to the letter. */
export function Trace({ config, onSolved }: RunnerProps<TraceConfig>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const work = useRef<{
    letter: CanvasRenderingContext2D;
    paint: CanvasRenderingContext2D;
    /** The paint, cut to the letter. */
    color: CanvasRenderingContext2D;
    left: Array<[number, number]>;
    total: number;
    last: [number, number] | null;
    solved: boolean;
  } | null>(null);

  const redraw = () => {
    const ctx = canvas.current?.getContext('2d');
    const w = work.current;
    if (!ctx || !w) return;
    const { color } = w;
    color.globalCompositeOperation = 'copy';
    color.drawImage(w.paint.canvas, 0, 0);
    color.globalCompositeOperation = 'destination-in';
    color.drawImage(w.letter.canvas, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(w.letter.canvas, 0, 0);
    ctx.drawImage(color.canvas, 0, 0);
  };

  const reset = () => {
    const letter = layer();
    letter.fillStyle = '#d5dbe3';
    drawLetter(letter, config.text);
    const { data } = letter.getImageData(0, 0, SIZE, SIZE);
    const left: Array<[number, number]> = [];
    for (let y = 0; y < SIZE; y += STEP) {
      for (let x = 0; x < SIZE; x += STEP) {
        if (data[(y * SIZE + x) * 4 + 3] > 128) left.push([x, y]);
      }
    }
    const paint = layer();
    paint.strokeStyle = '#1766c9';
    paint.lineWidth = BRUSH;
    paint.lineCap = 'round';
    work.current = {
      letter,
      paint,
      color: layer(),
      left,
      total: left.length,
      last: null,
      solved: false,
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
    const w = work.current;
    if (!w || w.solved || (!starting && !w.last)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const to: [number, number] = [
      ((e.clientX - box.left) / box.width) * SIZE,
      ((e.clientY - box.top) / box.height) * SIZE,
    ];
    const from = starting || !w.last ? to : w.last;
    w.last = to;
    w.paint.beginPath();
    w.paint.moveTo(...from);
    w.paint.lineTo(...to);
    w.paint.stroke();
    // Distance from each unpainted point to the stroke just made.
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const length = dx * dx + dy * dy;
    w.left = w.left.filter(([x, y]) => {
      const k = length
        ? Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / length))
        : 0;
      return Math.hypot(x - from[0] - k * dx, y - from[1] - k * dy) > BRUSH / 2;
    });
    if (w.left.length <= w.total * (1 - ENOUGH)) {
      w.solved = true;
      w.paint.fillStyle = '#22a35a';
      w.paint.fillRect(0, 0, SIZE, SIZE);
      onSolved({ answer: config.text, tries: 1, hintUsed: false });
    }
    redraw();
  };
  const lift = () => {
    if (work.current) work.current.last = null;
  };

  return (
    <div className="flex w-full flex-col items-center gap-4">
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
        className="aspect-square w-full max-w-[min(26rem,62dvh)] touch-none rounded-child bg-white shadow-lg shadow-black/10"
      />
      <Tile onClick={() => !work.current?.solved && reset()} aria-label={t('runner.eraseTrace')}>
        <Eraser className="size-8" aria-hidden />
      </Tile>
    </div>
  );
}
