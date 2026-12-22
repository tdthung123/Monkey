import { Download, Share2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

import {
  hasRoom,
  isBlank,
  lastBackup,
  makeBackup,
  markBackup,
  MAX_FILE_BYTES,
  readBackup,
  restore,
  summaryOf,
  type Backup,
  type Summary,
} from './backup';
import { MAX_CHILDREN, type Child } from './profiles';
import { useDrawings } from './drawings';
import { progressOf } from './store';

const box = 'rounded-adult bg-white p-4 shadow-sm';
const mainButton =
  'flex min-h-12 items-center gap-2 rounded-adult bg-brand px-5 font-bold text-white disabled:opacity-50';
const plainButton =
  'flex min-h-12 items-center gap-2 rounded-adult border-2 border-line bg-white px-5 font-bold';

const dateOf = (ms: number) => new Date(ms).toLocaleDateString('vi-VN');
const dayText = (day: string) => day.split('-').reverse().join('/');
const sizeOf = (bytes: number) =>
  bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} MB`;

function SaveFile({ child }: { child: Child }) {
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [last, setLast] = useState(() => lastBackup(child.id));
  const [failed, setFailed] = useState(false);
  const url = file?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const make = async () => {
    setFailed(false);
    try {
      const { name, text } = await makeBackup(child.id);
      const made = new File([text], name, { type: 'application/json' });
      setFile({ file: made, url: URL.createObjectURL(made) });
    } catch {
      setFailed(true);
    }
  };
  const saved = () => {
    markBackup(child.id);
    setLast(Date.now());
  };
  // On an iPhone this is the way into "Tệp"; other browsers may refuse this kind of file.
  const canShare = file && navigator.canShare?.({ files: [file.file] });
  const share = async () => {
    try {
      await navigator.share({ files: [file!.file] });
      saved();
    } catch {
      // Closed without sending.
    }
  };
  return (
    <>
      <p className="mt-1">
        Lưu kết quả, đồ trong nhà Mina, tranh vẽ và cài đặt của bé ra một tệp. Đổi máy hoặc lỡ xóa
        dữ liệu trình duyệt thì dùng tệp này để lấy lại.
      </p>
      <p className="mt-2 font-bold">
        {last ? `Lần sao lưu gần nhất: ${dateOf(last)}` : 'Chưa sao lưu lần nào.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {file ? (
          <>
            <a href={file.url} download={file.file.name} onClick={saved} className={mainButton}>
              <Download className="size-5" aria-hidden />
              Lưu vào máy ({sizeOf(file.file.size)})
            </a>
            {canShare && (
              <button type="button" onClick={share} className={plainButton}>
                <Share2 className="size-5" aria-hidden />
                Gửi đi hoặc lưu vào Tệp
              </button>
            )}
          </>
        ) : (
          <button type="button" onClick={make} className={mainButton}>
            Tạo tệp sao lưu
          </button>
        )}
      </div>
      <p aria-live="polite" className="mt-2 text-warning empty:hidden">
        {failed && 'Trình duyệt không đọc được dữ liệu của bé, nên chưa tạo được tệp.'}
      </p>
      {file && (
        <p className="mt-2 text-sm text-ink-soft">
          Nên cất tệp ở nơi khác ngoài máy này, ví dụ gửi cho chính mình qua Zalo hoặc email. Trong
          tệp có tên bé và tranh vẽ, không có mã của phụ huynh.
        </p>
      )}
    </>
  );
}

function Facts({ title, s }: { title: string; s: Summary }) {
  return (
    <div className="flex-1 basis-52 rounded-adult border-2 border-line p-3">
      <h4 className="font-bold">{title}</h4>
      {isBlank(s) ? (
        <p>Chưa có kết quả nào</p>
      ) : (
        <ul>
          <li>
            {s.rounds} màn trong {s.days} ngày
          </li>
          <li>{s.drawings} bức tranh</li>
          {s.last && <li>Chơi gần nhất: {dayText(s.last)}</li>}
        </ul>
      )}
    </div>
  );
}

/** From a file: in place of `child`, or as another child. Nothing happens before a choice. */
export function RestoreFile({
  child,
  onDone,
}: {
  child?: Child;
  /** Gets the words that say what happened. */
  onDone: (message: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const here = useDrawings(child?.id ?? '');
  const [backup, setBackup] = useState<Backup | null>(null);
  const [message, setMessage] = useState('');
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = child && summaryOf(progressOf(child.id), here?.length ?? 0);
  const name = backup?.child.name || 'bé';

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that the same file can be chosen again.
    e.target.value = '';
    if (!file) return;
    setMessage('');
    setSure(false);
    const found = file.size <= MAX_FILE_BYTES ? readBackup(await file.text()) : null;
    setBackup(found);
    if (!found) setMessage('Tệp này không phải tệp sao lưu của Bé vui học, hoặc đã bị hỏng.');
  };
  const run = async (into: string | null) => {
    setBusy(true);
    try {
      await restore(backup!, into);
      setBackup(null);
      onDone(
        into
          ? `Đã lấy lại kết quả của ${name}.`
          : `Đã thêm ${name} vào máy này. Bé này chưa có mã, mời đặt mã ở Góc người lớn.`,
      );
    } catch {
      setMessage('Máy hết chỗ hoặc trình duyệt không cho lưu. Dữ liệu đang có vẫn còn nguyên.');
    }
    setBusy(false);
    setSure(false);
  };

  return (
    <div>
      <input ref={picker} type="file" onChange={read} className="hidden" aria-label="Tệp sao lưu" />
      {!backup && (
        <button type="button" onClick={() => picker.current?.click()} className={plainButton}>
          Chọn tệp sao lưu
        </button>
      )}
      {backup && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-3">
            <Facts
              title={`Trong tệp: ${name}${backup.made ? `, lưu ngày ${dateOf(backup.made)}` : ''}`}
              s={summaryOf(backup.progress, backup.drawings.filter(Boolean).length)}
            />
            {mine && !isBlank(mine) && (
              <Facts title={`Đang có trên máy: ${child.name || 'bé này'}`} s={mine} />
            )}
          </div>
          {sure ? (
            <>
              <p className="font-bold text-danger">
                Kết quả và tranh vẽ đang có của {child!.name || 'bé này'} sẽ mất, không lấy lại
                được. Nếu còn cần, mời tạo tệp sao lưu trước.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(child!.id)}
                  className="min-h-12 rounded-adult bg-danger px-5 font-bold text-white"
                >
                  Thay bằng bản trong tệp
                </button>
                <button type="button" onClick={() => setSure(false)} className={plainButton}>
                  Giữ lại
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-3">
              {mine && isBlank(mine) ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(child.id)}
                  className={mainButton}
                >
                  Lấy lại vào máy này
                </button>
              ) : (
                <>
                  {hasRoom() && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(null)}
                      className={mainButton}
                    >
                      Thêm thành một bé riêng
                    </button>
                  )}
                  {child && (
                    <button type="button" onClick={() => setSure(true)} className={plainButton}>
                      Thay kết quả của {child.name || 'bé này'}
                    </button>
                  )}
                </>
              )}
              <button type="button" onClick={() => setBackup(null)} className={plainButton}>
                Thôi
              </button>
            </div>
          )}
          {!child && !hasRoom() && <p>Máy này đã có đủ {MAX_CHILDREN} bé.</p>}
        </div>
      )}
      <p aria-live="polite" className="mt-3 font-bold empty:hidden">
        {message}
      </p>
    </div>
  );
}

export function BackupSection({
  child,
  onDone,
}: {
  child: Child;
  onDone: (message: string) => void;
}) {
  return (
    <section id="backup" className={box}>
      <h2 className="text-xl font-bold">Sao lưu</h2>
      <SaveFile child={child} />
      <h3 className="mt-5 font-bold">Lấy lại từ tệp</h3>
      <p className="mb-3">
        Trang cho xem trong tệp có gì trước khi thay đổi. Mã của phụ huynh trên máy này giữ nguyên.
      </p>
      <RestoreFile child={child} onDone={onDone} />
    </section>
  );
}
