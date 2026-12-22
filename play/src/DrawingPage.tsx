import { Check, Eraser, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { COLORS } from './art';
import { cn } from './cn';
import { Confetti } from './Confetti';
import { DRAW_HELLO, DRAW_SAVED } from './content/daily';
import { addDrawing, MAX_DRAWINGS, removeDrawing, useDrawings, type Drawing } from './drawings';
import { Picture } from './Picture';
import { useChildren } from './profiles';
import { paths } from './route';
import { useSound } from './sound';
import { hangDrawing, questState, takeDown, useProgress } from './store';
import { giftButton, goButton, sign, sunButton } from './styles';

const PENS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black'];
const SIZES = [12, 26, 54];
const STAMPS = ['star', 'red-heart', 'cherry-blossom', 'butterfly', 'monkey-face'];
/** The board, and the smaller picture that is kept. */
const BOARD = 900;
const KEPT = 600;
const UNDO = 8;

const tool = 'flex size-10 items-center justify-center rounded-full border-4 shadow-sm sm:size-13';

export function Board({
  full,
  small,
  onSave,
}: {
  full: boolean;
  /** Something stands above it: leave room for the colours below. */
  small?: boolean;
  onSave: (image: string) => Promise<void>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef(new Map<number, [number, number]>());
  const before = useRef<ImageData[]>([]);
  const [color, setColor] = useState('red');
  const [size, setSize] = useState(SIZES[1]);
  const [stamp, setStamp] = useState<string | null>(null);
  const [steps, setSteps] = useState(0);
  const [problem, setProblem] = useState(false);
  const [saving, setSaving] = useState(false);

  const paper = () => canvas.current!.getContext('2d', { willReadFrequently: true })!;
  const remember = () => {
    before.current = [...before.current, paper().getImageData(0, 0, BOARD, BOARD)].slice(-UNDO);
    setSteps(before.current.length);
  };
  const place = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - box.left) / box.width) * BOARD,
      ((e.clientY - box.top) / box.height) * BOARD,
    ];
  };
  const line = (from: [number, number], to: [number, number]) => {
    const ctx = paper();
    ctx.strokeStyle = COLORS[color].hex;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const at = place(e);
    if (last.current.size === 0) remember();
    if (stamp) {
      const image = e.currentTarget.parentElement!.querySelector<HTMLImageElement>(
        `[data-stamp="${stamp}"] img`,
      );
      const width = 90 + size * 3;
      if (image) paper().drawImage(image, at[0] - width / 2, at[1] - width / 2, width, width);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current.set(e.pointerId, at);
    line(at, at);
  };
  const draw = (e: PointerEvent<HTMLCanvasElement>) => {
    const from = last.current.get(e.pointerId);
    if (!from) return;
    const to = place(e);
    last.current.set(e.pointerId, to);
    line(from, to);
  };
  const lift = (e: PointerEvent) => last.current.delete(e.pointerId);
  const undo = () => {
    const image = before.current.pop();
    if (image) paper().putImageData(image, 0, 0);
    setSteps(before.current.length);
  };
  const clear = () => {
    remember();
    paper().clearRect(0, 0, BOARD, BOARD);
  };
  const save = async () => {
    const small = document.createElement('canvas');
    small.width = small.height = KEPT;
    const ctx = small.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, KEPT, KEPT);
    ctx.drawImage(canvas.current!, 0, 0, KEPT, KEPT);
    setSaving(true);
    setProblem(false);
    try {
      // Browsers that cannot write WebP make a PNG instead.
      await onSave(small.toDataURL('image/webp', 0.9));
    } catch {
      setProblem(true);
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 short:flex-row short:items-start short:justify-center lg:landscape:flex-row lg:landscape:items-start lg:landscape:justify-center">
      <canvas
        ref={canvas}
        width={BOARD}
        height={BOARD}
        role="img"
        aria-label="Bảng vẽ"
        onPointerDown={down}
        onPointerMove={draw}
        onPointerUp={lift}
        onPointerCancel={lift}
        className={cn(
          'aspect-square w-full touch-none rounded-child border-4 border-white bg-white shadow-lg',
          small
            ? 'max-w-[38dvh] sm:max-w-[40dvh] short:max-w-[55dvh] lg:landscape:max-w-[max(16rem,min(38rem,100dvh-19rem))]'
            : 'max-w-[54dvh] short:max-w-[70dvh] lg:landscape:max-w-[max(16rem,min(38rem,100dvh-13rem))]',
        )}
      />
      <div className="flex max-w-xl flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Bút màu">
          {PENS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setStamp(null);
              }}
              aria-pressed={!stamp && c === color}
              aria-label={`màu ${COLORS[c].name}`}
              className={cn(tool, !stamp && c === color ? 'scale-110 border-ink' : 'border-white')}
              style={{ background: COLORS[c].hex }}
            />
          ))}
          {STAMPS.map((s) => (
            <button
              key={s}
              type="button"
              data-stamp={s}
              onClick={() => setStamp(s)}
              aria-pressed={s === stamp}
              aria-label="Con dấu"
              className={cn(
                tool,
                'bg-white',
                s === stamp ? 'scale-110 border-ink' : 'border-white',
              )}
            >
              <Picture id={s} className="size-8" />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {SIZES.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => setSize(s)}
              aria-pressed={s === size}
              aria-label={['Nét nhỏ', 'Nét vừa', 'Nét to'][i]}
              className={cn(tool, 'bg-white', s === size ? 'border-ink' : 'border-white')}
            >
              <span
                className="rounded-full bg-ink"
                style={{ width: 8 + i * 9, height: 8 + i * 9 }}
              />
            </button>
          ))}
          <button
            type="button"
            onClick={undo}
            disabled={!steps}
            aria-label="Bỏ nét vừa vẽ"
            className={cn(tool, 'border-white bg-white disabled:opacity-50')}
          >
            <Undo2 className="size-6" aria-hidden />
          </button>
          <button
            type="button"
            onClick={clear}
            disabled={!steps}
            aria-label="Xóa hết để vẽ lại"
            className={cn(tool, 'border-white bg-white disabled:opacity-50')}
          >
            <Eraser className="size-6" aria-hidden />
          </button>
        </div>
        <button
          type="button"
          onClick={save}
          disabled={!steps || full || saving}
          className={cn(goButton, 'disabled:opacity-60')}
        >
          <Check className="size-8" aria-hidden />
          Treo lên tường
        </button>
        <p aria-live="polite" className="text-center text-lg font-bold">
          {full && <span className={sign}>Hộp tranh đầy rồi, bé bỏ bớt một bức nhé!</span>}
          {problem && <span className={sign}>Máy này không cất được tranh.</span>}
        </p>
      </div>
    </div>
  );
}

function BigDrawing({ drawing, onClose }: { drawing: Drawing; onClose: () => void }) {
  const hung = useProgress().hung.includes(drawing.id);
  const [sure, setSure] = useState(false);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-child border-4 border-white bg-white/95 p-4 shadow-xl">
      <img
        src={drawing.image}
        alt="Tranh của bé"
        className="aspect-square w-full max-w-[56dvh] rounded-2xl border-8 border-[#b9733a]"
      />
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onClose} className={goButton}>
          Xong
        </button>
        <button
          type="button"
          onClick={() => (hung ? takeDown(drawing.id) : hangDrawing(drawing.id))}
          className={sunButton}
        >
          <Picture id="house-with-garden" className="size-10" />
          {hung ? 'Gỡ xuống' : 'Treo lên'}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!sure) return setSure(true);
            takeDown(drawing.id);
            void removeDrawing(drawing.id);
            onClose();
          }}
          aria-label={sure ? undefined : 'Bỏ bức tranh này'}
          className={cn(giftButton, !sure && 'edge-slate-300 bg-white! text-ink-soft!')}
        >
          <Trash2 className="size-8" aria-hidden />
          {sure && 'Bỏ thật nhé?'}
        </button>
      </div>
    </div>
  );
}

export function DrawingPage() {
  const { say, effect } = useSound();
  const { current } = useChildren();
  const drawings = useDrawings(current);
  const { hung } = useProgress();
  const surprise = questState(useProgress()) === 'done';
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const shown = drawings?.find((d) => d.id === open);

  useEffect(() => {
    say(DRAW_HELLO);
  }, [say]);

  const save = async (image: string) => {
    hangDrawing(await addDrawing(current, image));
    setSaved(image);
    window.scrollTo(0, 0);
    effect('cheer');
    say(DRAW_SAVED, 0.4);
  };

  if (saved)
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-child border-4 border-white bg-white/95 p-6 text-center shadow-xl">
        <Confetti />
        <img
          src={saved}
          alt="Tranh của bé"
          className="w-full max-w-[46dvh] animate-[celebrate_400ms_ease-out] rounded-2xl border-8 border-[#b9733a]"
        />
        <p className="font-black text-3xl">Bức tranh đẹp quá!</p>
        <div className="flex flex-wrap justify-center gap-4">
          {surprise && (
            <a href={paths.daily} className={giftButton}>
              <Picture id="wrapped-gift" className="size-10" />
              Mở hộp bất ngờ
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              setSaved(null);
              window.scrollTo(0, 0);
            }}
            className={sunButton}
          >
            <Picture id="artist-palette" className="size-10" />
            Vẽ nữa
          </button>
          <a href={paths.house} className={goButton}>
            <Picture id="house-with-garden" className="size-10" />
            Xem trên tường
          </a>
        </div>
      </div>
    );

  return (
    <>
      {shown && <BigDrawing key={shown.id} drawing={shown} onClose={() => setOpen(null)} />}
      {/* Stays there while looking at an old drawing, so that the new one is not lost. */}
      <div className={cn(shown && 'hidden')}>
        <Board full={(drawings?.length ?? 0) >= MAX_DRAWINGS} onSave={save} />
      </div>
      {Boolean(drawings?.length) && (
        <section className="mt-6">
          <h2 className={cn(sign, 'mb-3 w-fit text-2xl')}>Tranh của bé</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {drawings!.map((d, i) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setOpen(d.id);
                  window.scrollTo(0, 0);
                }}
                aria-label={`Tranh ${i + 1}`}
                className="relative overflow-hidden rounded-2xl border-4 border-white bg-white shadow-lg"
              >
                <img src={d.image} alt="" className="aspect-square w-full" />
                {hung.includes(d.id) && (
                  <Picture
                    id="house-with-garden"
                    className="absolute bottom-1 right-1 size-8 rounded-full bg-white"
                  />
                )}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
