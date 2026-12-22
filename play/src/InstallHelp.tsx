import { Download, X } from 'lucide-react';
import { useState } from 'react';

import { install, useInstall } from './install';
import { Picture } from './Picture';
import { paths } from './route';
import { roundsPlayed, useProgress } from './store';

/** For grown-ups: the steps for the browser they are holding. */
export function InstallHelp() {
  const kind = useInstall();
  if (kind === 'installed') return <p>Trang đã có trên màn hình chính của máy này.</p>;
  if (kind === 'ready')
    return (
      <button
        type="button"
        onClick={install}
        className="flex min-h-12 items-center gap-2 rounded-adult bg-brand px-5 font-bold text-white"
      >
        <Download className="size-5" aria-hidden />
        Đưa ra màn hình chính
      </button>
    );
  return (
    <>
      {kind === 'inside' && (
        <p>
          Trang đang mở bên trong một ứng dụng khác. Mời bấm nút ba chấm và chọn mở bằng trình duyệt
          (Safari hoặc Chrome) để tiến độ của bé được giữ lại, rồi làm như sau:
        </p>
      )}
      <ul className="list-disc space-y-1 pl-5">
        {kind !== 'android' && (
          <li>iPhone, iPad: mở bằng Safari, bấm nút Chia sẻ, chọn “Thêm vào MH chính”.</li>
        )}
        {kind !== 'ios' && (
          <li>Android: mở bằng Chrome, bấm dấu ba chấm, chọn “Thêm vào màn hình chính”.</li>
        )}
      </ul>
      {kind !== 'android' && (
        <p className="mt-2">
          Trên iPhone và iPad nên làm bước này trước khi cho bé chơi. Safari có thể tự xóa tiến độ
          nếu trang không được mở trong 7 ngày, còn biểu tượng ngoài màn hình chính thì không bị.
        </p>
      )}
    </>
  );
}

const DISMISSED = 'be-vui-hoc.install';
const ROUNDS = 3;

/** On the home page, once the child has played a little. Closed once, it stays away. */
export function InstallCard() {
  const kind = useInstall();
  const rounds = roundsPlayed(useProgress());
  const [closed, setClosed] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) === '1';
    } catch {
      return false;
    }
  });
  if (closed || kind === 'installed' || kind === 'other' || rounds < ROUNDS) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // Shown again next time.
    }
  };
  return (
    <aside className="flex items-center gap-3 rounded-child bg-white/95 p-3 font-sans shadow-lg">
      <Picture id="mobile-phone" className="size-12 shrink-0" />
      <p className="flex-1 leading-snug">
        <strong>Bố mẹ ơi!</strong> Đưa Mina ra màn hình chính để bé mở nhanh và không mất tiến độ.{' '}
        <a href={paths.about} className="inline-block py-1 font-bold text-brand underline">
          Xem cách làm
        </a>
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Đóng lời mời"
        className="flex size-11 shrink-0 items-center justify-center self-start rounded-full"
      >
        <X className="size-6" aria-hidden />
      </button>
    </aside>
  );
}
