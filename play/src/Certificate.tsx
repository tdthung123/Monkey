import { Printer } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from './cn';
import { LESSONS, TOPICS } from './content/lessons';
import { Monkey } from './Monkey';
import { Picture } from './Picture';
import type { Child } from './profiles';
import { levelKey, type Progress } from './store';

/** A4 on its side. Everything is measured in its width, so the preview is what gets printed. */
function Certificate({
  name,
  reason,
  from,
  className,
}: {
  name: string;
  reason: string;
  from: string;
  className?: string;
}) {
  const now = new Date();
  return (
    <div
      className={cn(
        '@container relative aspect-[297/209] w-full overflow-hidden bg-[#fffaf0] font-child text-ink [print-color-adjust:exact]',
        className,
      )}
    >
      <div className="absolute inset-[2cqw] rounded-[2.5cqw] border-[0.8cqw] border-[#e0a100]" />
      <div className="absolute inset-[3.4cqw] rounded-[1.8cqw] border-[0.25cqw] border-[#e0a100]" />
      {['left-[5cqw] top-[5cqw]', 'right-[5cqw] top-[5cqw]'].map((at) => (
        <Picture key={at} id="glowing-star" className={cn('absolute w-[8cqw]', at)} />
      ))}
      <Monkey hat="graduation-cap" className="absolute! bottom-[6cqw] left-[7cqw] w-[17cqw]" />
      <Picture id="trophy" className="absolute bottom-[7cqw] left-[25cqw] w-[9cqw]" />
      <div className="absolute inset-x-[8cqw] top-[7cqw] flex flex-col items-center text-center">
        <p className="font-black text-[8.5cqw] leading-none text-[#c4271b]">GIẤY KHEN</p>
        <p className="mt-[2.5cqw] text-[2.6cqw] font-bold">Mina tặng bé</p>
        <p
          className="mt-[1cqw] w-[64cqw] border-b-[0.2cqw] border-dotted border-ink/50 pb-[0.6cqw] font-black leading-tight text-brand-dark"
          style={{ fontSize: name.length > 18 ? '4.2cqw' : '6cqw', minHeight: '8cqw' }}
        >
          {name}
        </p>
        <p className="mt-[2.2cqw] max-w-[72cqw] text-[3cqw] font-extrabold leading-snug">
          {reason}
        </p>
      </div>
      <div className="absolute bottom-[6.5cqw] right-[8cqw] w-[36cqw] text-center text-[2.1cqw] font-bold">
        <p>
          Ngày {now.getDate()} tháng {now.getMonth() + 1} năm {now.getFullYear()}
        </p>
        <p className="mt-[0.4cqw]">Người trao</p>
        <p className="mt-[5cqw] min-h-[3.4cqw] font-black text-[2.6cqw]">{from}</p>
      </div>
    </div>
  );
}

const field = 'h-12 w-full rounded-adult border-2 border-line bg-white px-3';

export function CertificateMaker({ child, progress }: { child: Child; progress: Progress }) {
  const played = Object.keys(progress.done).length;
  const reasons = [
    'Đã chăm chỉ học và chơi cùng Mina',
    ...(played ? [`Đã chơi xong ${played} màn học và trò chơi`] : []),
    // Every level of every lesson of the topic.
    ...TOPICS.filter((topic) =>
      LESSONS.filter((l) => l.topic === topic.id).every((l) =>
        Array.from({ length: l.levels }, (_, i) => progress.done[levelKey(l.id, i + 1)]).every(
          Boolean,
        ),
      ),
    ).map((topic) => `Đã hoàn thành chủ đề “${topic.name}”`),
    ...(progress.hung.length ? ['Đã vẽ những bức tranh thật đẹp'] : []),
    'Đã biết giữ lời, đến giờ là nghỉ',
  ];
  const [typed, setTyped] = useState<string | null>(null);
  const [reason, setReason] = useState(reasons[0]);
  const [from, setFrom] = useState(child.parent);
  const name = typed ?? child.name;
  const sheet = { name, reason, from };
  return (
    <section className="rounded-adult bg-white p-4 shadow-sm">
      <h2 className="text-xl font-bold">In giấy khen</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>
          Tên trên giấy khen
          <input
            value={name}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={30}
            autoComplete="off"
            className={field}
          />
        </label>
        <label>
          Người trao
          <input
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            maxLength={30}
            autoComplete="off"
            placeholder="Ví dụ: Bố và mẹ"
            className={field}
          />
        </label>
        <label className="sm:col-span-2">
          Khen bé vì
          <select value={reason} onChange={(e) => setReason(e.target.value)} className={field}>
            {reasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      <Certificate {...sheet} className="mt-4 shadow-md" />
      <button
        type="button"
        onClick={() => window.print()}
        className="mt-4 flex min-h-12 items-center gap-2 rounded-adult bg-brand px-6 font-bold text-white"
      >
        <Printer className="size-5" aria-hidden />
        In hoặc lưu PDF
      </button>
      <p className="mt-2 text-sm text-ink-soft">
        Giấy A4, in ngang. Nếu bấm mà không thấy gì, mời mở trang bằng Safari hoặc Chrome.
      </p>
      {createPortal(
        <div className="print-sheet hidden print:block">
          <Certificate {...sheet} />
        </div>,
        document.body,
      )}
    </section>
  );
}
