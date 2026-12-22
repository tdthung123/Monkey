import { ArrowLeft, Lock } from 'lucide-react';
import { useState } from 'react';

import { lastBackup } from './backup';
import { BackupSection, RestoreFile } from './BackupSection';
import { CertificateMaker } from './Certificate';
import { cn } from './cn';
import { ageName, AGES, isAge } from './content/ages';
import { LESSONS, TOPICS } from './content/lessons';
import { Gate } from './Gate';
import { InstallHelp } from './InstallHelp';
import { cancelReset, lockOf, removePin } from './pin';
import { dateAndTime, ForgotPin, PinForm, Unlock } from './PinForms';
import { musicOf, setMusic } from './music';
import { Picture } from './Picture';
import { changeChild, faceOf, useChildren, type Child } from './profiles';
import { PLAY_CHOICES, REST_CHOICES, restOf, setRest } from './rest';
import { paths } from './route';
import {
  clearProgressOf,
  localDay,
  playAs,
  progressOf,
  removeChild,
  roundsPlayed,
  useProgress,
  type Progress,
} from './store';

const box = 'rounded-adult bg-white p-4 shadow-sm';
const field = 'h-12 rounded-adult border-2 border-line bg-white px-3';
const plainButton = 'min-h-12 rounded-adult border-2 border-line px-5 font-bold';

const ALL_TOPICS = [...TOPICS, { id: 'vietnam', name: 'Mina du lịch Việt Nam' }];
const topicOf = Object.fromEntries(LESSONS.map((l) => [l.id, l.topic]));
const lessonOf = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
const nameOf = (c: Child, list: Child[]) => c.name || `Bé ${list.indexOf(c) + 1}`;

/** The last seven days, oldest first. */
function Week({ progress }: { progress: Progress }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    const day = progress.perDay[localDay(date)];
    return {
      label: date.getDay() ? `T${date.getDay() + 1}` : 'CN',
      minutes: Math.round((day?.seconds ?? 0) / 60),
      rounds: day?.rounds ?? 0,
    };
  });
  const most = Math.max(10, ...days.map((d) => d.minutes));
  return (
    <>
      <h3 className="mt-5 font-bold">Số phút chơi trong 7 ngày qua</h3>
      <ul className="mt-2 grid grid-cols-7 gap-2 text-center text-sm">
        {days.map((d, i) => (
          <li key={i} className="flex flex-col items-center">
            <span className="flex h-28 w-full flex-col items-center justify-end">
              <span className="font-bold">{d.minutes || ''}</span>
              <span
                className="w-full max-w-8 rounded-t bg-brand"
                style={{ height: `${(d.minutes / most) * 80}%` }}
              />
            </span>
            <span className="w-full border-t border-line pt-1">{d.label}</span>
            <span className="text-ink-soft">{d.rounds ? `${d.rounds} màn` : '–'}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Learned({ child, progress }: { child: Child; progress: Progress }) {
  const records = Object.entries(progress.done).map(([key, record]) => {
    const [id, level] = key.split('#');
    return { lesson: lessonOf[id], level: Number(level), record };
  });
  const known = records.filter((r) => r.lesson);
  if (!known.length) return <p className="mt-3">Bé chưa chơi bài nào.</p>;
  const nameOfLevel = ({ lesson, level }: (typeof known)[number]) =>
    lesson.levels > 1 ? `${lesson.title}, màn ${level}` : lesson.title;
  // Fewer than six in ten right at once, among those with enough questions to say so.
  const hard = known
    .filter(({ record: r }) => r.questions >= 3 && r.firstTry / r.questions < 0.6)
    .sort((a, b) => a.record.firstTry / a.record.questions - b.record.firstTry / b.record.questions)
    .slice(0, 4);
  return (
    <>
      <p className="mt-1">
        Đã học {progress.days.length} ngày, chơi {roundsPlayed(progress)} màn.
      </p>
      <Week progress={progress} />
      <h3 className="mt-5 font-bold">Theo chủ đề</h3>
      <p className="text-sm text-ink-soft">
        “Đúng ngay” là số câu bé làm đúng ở lần chạm đầu tiên, tính cho lần chơi gần nhất. Bấm vào
        chủ đề để xem từng bài.
      </p>
      <div className="mt-2">
        {ALL_TOPICS.map((topic) => {
          const rows = known.filter((r) => topicOf[r.lesson.id] === topic.id);
          if (!rows.length) return null;
          const lessons = LESSONS.filter((l) => l.topic === topic.id);
          const levels = lessons.reduce((sum, l) => sum + l.levels, 0);
          const questions = rows.reduce((sum, r) => sum + r.record.questions, 0);
          const right = rows.reduce((sum, r) => sum + r.record.firstTry, 0);
          return (
            <details key={topic.id} className="border-t border-line py-2">
              <summary className="min-h-10 cursor-pointer content-center">
                <strong>{topic.name}</strong>: đã chơi {rows.length}/{levels} màn
                {questions > 0 && `, đúng ngay ${Math.round((right / questions) * 100)}%`}
              </summary>
              <table className="mt-1 w-full text-left">
                <thead className="text-sm text-ink-soft">
                  <tr>
                    <th className="py-1 font-normal">Bài</th>
                    <th className="px-2 font-normal">Đúng ngay</th>
                    <th className="font-normal">Số lần chơi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={nameOfLevel(row)} className="border-t border-line">
                      <td className="py-2">{nameOfLevel(row)}</td>
                      <td className="px-2">
                        {row.record.questions
                          ? `${row.record.firstTry}/${row.record.questions}`
                          : '–'}
                      </td>
                      <td>{row.record.times}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          );
        })}
      </div>
      {hard.length > 0 && (
        <>
          <h3 className="mt-4 font-bold">Nên chơi thêm cùng bé</h3>
          <ul className="mt-1 list-disc pl-5">
            {hard.map((row) => (
              <li key={nameOfLevel(row)}>
                <a
                  href={paths.play(row.lesson.id, row.level)}
                  // Whoever played last, this round is for the child of this report.
                  onClick={() => playAs(child.id)}
                  className="inline-block py-1 text-brand underline"
                >
                  {nameOfLevel(row)}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function RestSettings({ child }: { child: Child }) {
  const [{ play, rest }, setShown] = useState(() => restOf(child.id));
  const change = (nextPlay: number, nextRest: number) => {
    setRest(child.id, nextPlay, nextRest);
    setShown({ ...restOf(child.id), play: nextPlay, rest: nextRest });
  };
  return (
    <section className={box}>
      <h2 className="text-xl font-bold">Giờ nghỉ</h2>
      <p className="mt-1">
        Đến giờ, Mina đi ngủ và mời bé đứng dậy chơi việc khác. Nếu bé đang chơi dở một màn, trang
        chờ thêm nhiều nhất 3 phút. Người lớn có thể mở khóa sớm. Giờ chơi tính riêng cho từng bé.
      </p>
      <div className="mt-3 flex flex-wrap gap-4">
        <label className="flex items-center gap-2">
          Chơi
          <select
            value={play}
            onChange={(e) => change(Number(e.target.value), rest)}
            className={field}
          >
            {PLAY_CHOICES.map((m) => (
              <option key={m} value={m}>
                {m ? `${m} phút` : 'không giới hạn'}
              </option>
            ))}
          </select>
        </label>
        {play > 0 && (
          <label className="flex items-center gap-2">
            rồi nghỉ
            <select
              value={rest}
              onChange={(e) => change(play, Number(e.target.value))}
              className={field}
            >
              {REST_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {m} phút
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </section>
  );
}

function MusicSetting({ child }: { child: Child }) {
  const [on, setOn] = useState(() => musicOf(child.id));
  return (
    <section className={box}>
      <h2 className="text-xl font-bold">Âm thanh</h2>
      <label className="mt-2 flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setMusic(child.id, e.target.checked);
            setOn(e.target.checked);
          }}
          className="size-6 accent-brand"
        />
        Nhạc nền ở các trang chọn bài
      </label>
      <p className="text-sm text-ink-soft">
        Trong lúc bé làm bài không có nhạc. Nút loa ở đầu trang tắt mọi tiếng.
      </p>
    </section>
  );
}

function PinSetting({ child, onChange }: { child: Child; onChange: () => void }) {
  const [locked, setLocked] = useState(() => lockOf(child.id) !== null);
  return (
    <section className={box}>
      <h2 className="text-xl font-bold">Mã của phụ huynh</h2>
      <p className="mt-1">
        {locked
          ? 'Phần này của bé đang có mã riêng.'
          : 'Chưa có mã: người lớn nào trả lời được phép nhân đều mở được phần này.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={onChange} className={plainButton}>
          {locked ? 'Đổi mã' : 'Đặt mã'}
        </button>
        {locked && (
          <button
            type="button"
            onClick={() => {
              removePin(child.id);
              setLocked(false);
            }}
            className={plainButton}
          >
            Bỏ mã
          </button>
        )}
      </div>
    </section>
  );
}

function ChildSettings({ child, onRemoved }: { child: Child; onRemoved: () => void }) {
  const alone = useChildren().list.length < 2;
  const [confirming, setConfirming] = useState<'progress' | 'child' | null>(null);
  return (
    <section className={box}>
      <h2 className="text-xl font-bold">Dữ liệu của bé</h2>
      <p className="mt-1">
        Tên, tiến độ và tranh vẽ chỉ nằm trên máy này, không gửi đi đâu. Trước khi xóa, mời sao lưu
        nếu sau này còn cần.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {confirming ? (
          <>
            <button
              type="button"
              onClick={() => {
                if (confirming === 'progress') clearProgressOf(child.id);
                else {
                  removeChild(child.id);
                  onRemoved();
                }
                setConfirming(null);
              }}
              className="min-h-12 rounded-adult bg-danger px-5 font-bold text-white"
            >
              {confirming === 'progress'
                ? 'Xóa tiến độ, không lấy lại được'
                : 'Xóa bé này và mọi tranh vẽ'}
            </button>
            <button type="button" onClick={() => setConfirming(null)} className={plainButton}>
              Giữ lại
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirming('progress')}
              className="min-h-12 rounded-adult border-2 border-danger px-5 font-bold text-danger"
            >
              Xóa tiến độ, chơi lại từ đầu
            </button>
            {!alone && (
              <button
                type="button"
                onClick={() => setConfirming('child')}
                className="min-h-12 rounded-adult border-2 border-danger px-5 font-bold text-danger"
              >
                Xóa bé này khỏi máy
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Longer ago than this, a new backup is suggested. */
const REMIND_MS = 30 * 24 * 60 * 60 * 1000;

const TABS = [
  ['results', 'Kết quả'],
  ['settings', 'Cài đặt'],
  ['backup', 'Sao lưu'],
] as const;
type Tab = (typeof TABS)[number][0];

/** Everything about one child, for the grown-up who looks after it. */
function Report({
  child,
  toBackup,
  onPin,
  onRestored,
  onRemoved,
}: {
  child: Child;
  toBackup: boolean;
  onPin: () => void;
  onRestored: (message: string) => void;
  onRemoved: () => void;
}) {
  // Draws again when the progress of the current child changes.
  useProgress();
  const progress = progressOf(child.id);
  /** Fields that keep what they show are drawn anew after a file was opened. */
  const [version, setVersion] = useState(0);
  const old = Date.now() - lastBackup(child.id) > REMIND_MS;
  const [tab, setTab] = useState<Tab>(toBackup ? 'backup' : 'results');
  return (
    <div key={version} className="flex flex-col gap-6">
      <div role="tablist" aria-label="Góc người lớn" className="grid grid-cols-3 gap-2">
        {TABS.map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls="tab-panel"
            onClick={() => setTab(id)}
            className={cn(
              'min-h-12 rounded-adult border-2 px-2 font-bold',
              tab === id ? 'border-brand bg-brand text-white' : 'border-line bg-white',
            )}
          >
            {name}
          </button>
        ))}
      </div>
      {old && tab !== 'backup' && roundsPlayed(progress) >= 10 && (
        <p className="flex flex-wrap items-center justify-between gap-x-4 rounded-adult bg-sun-50 px-4 py-2">
          Đã lâu chưa sao lưu kết quả của bé.
          <button
            type="button"
            onClick={() => setTab('backup')}
            className="min-h-11 text-brand underline"
          >
            Sao lưu ngay
          </button>
        </p>
      )}
      <div
        role="tabpanel"
        id="tab-panel"
        aria-labelledby={`tab-${tab}`}
        className="flex flex-col gap-6"
      >
        {tab === 'results' && (
          <>
            <section className={box}>
              <h2 className="text-xl font-bold">Bé học được gì</h2>
              <Learned child={child} progress={progress} />
            </section>
            <CertificateMaker child={child} progress={progress} />
          </>
        )}
        {tab === 'settings' && (
          <>
            <section className={box}>
              <h2 className="text-xl font-bold">Về bé</h2>
              <label className="mt-2 flex flex-wrap items-center gap-2">
                Tên của bé
                <input
                  defaultValue={child.name}
                  maxLength={30}
                  autoComplete="off"
                  placeholder="không bắt buộc"
                  onChange={(e) => changeChild(child.id, { name: e.target.value.trim() })}
                  className={cn(field, 'min-w-0 flex-1')}
                />
              </label>
              <label className="mt-3 flex items-center gap-2">
                Tuổi, để gợi ý bài hợp với bé
                <select
                  value={child.age ?? ''}
                  onChange={(e) => {
                    const age = Number(e.target.value);
                    changeChild(child.id, { age: isAge(age) ? age : null });
                  }}
                  className={field}
                >
                  <option value="">chưa chọn</option>
                  {AGES.map((age) => (
                    <option key={age} value={age}>
                      {ageName(age)}
                    </option>
                  ))}
                </select>
              </label>
            </section>
            <RestSettings child={child} />
            <MusicSetting child={child} />
            <PinSetting child={child} onChange={onPin} />
            <section className={box}>
              <h2 className="text-xl font-bold">Đưa ra màn hình chính</h2>
              <div className="mt-2">
                <InstallHelp />
              </div>
            </section>

            <section className="text-sm text-ink-soft">
              <h2 className="font-bold">Nguồn</h2>
              <p>
                Chủ đề bài học theo Chương trình giáo dục mầm non (01/VBHN-BGDĐT). Các câu hỏi chưa
                được giáo viên mầm non duyệt. Truyện kể ngắn dựa theo truyền thuyết và đồng dao Việt
                Nam, đã rút gọn cho bé. Hình: Fluent Emoji của Microsoft (giấy phép MIT) và hình tự
                vẽ. Giọng đọc: máy đọc Piper, huấn luyện từ bộ dữ liệu VAIS-1000 (giấy phép CC BY
                4.0).
              </p>
            </section>
          </>
        )}
        {tab === 'backup' && (
          <>
            <BackupSection
              child={child}
              onDone={(message) => {
                setVersion(version + 1);
                onRestored(message);
              }}
            />
            <ChildSettings child={child} onRemoved={onRemoved} />
          </>
        )}
      </div>
    </div>
  );
}

/** Which child it is about. Shows nothing about how they do. */
function ChildList({
  onChoose,
  onRestored,
}: {
  onChoose: (id: string) => void;
  onRestored: (message: string) => void;
}) {
  const { list } = useChildren();
  const [restoring, setRestoring] = useState<'ask' | 'open' | null>(null);
  return (
    <section>
      <h2 className="text-xl font-bold">Phụ huynh của bé nào?</h2>
      <p className="mt-1">Mỗi bé có kết quả, cài đặt và mã riêng.</p>
      <ul className="mt-4 flex flex-col gap-3">
        {list.map((c) => {
          const locked = lockOf(c.id) !== null;
          return (
            <li key={c.id}>
              <button
                type="button"
                data-parent-of={c.id}
                onClick={() => onChoose(c.id)}
                className={cn(box, 'flex w-full items-center gap-4 text-left')}
              >
                <Picture id={faceOf(c)} className="size-14 shrink-0" />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate text-lg">{nameOf(c, list)}</strong>
                  <span className="block truncate text-ink-soft">
                    {c.parent || (locked ? 'Đã có mã riêng' : 'Chưa đặt mã')}
                  </span>
                </span>
                {locked && <Lock className="size-5 shrink-0 text-ink-soft" aria-label="Có mã" />}
              </button>
            </li>
          );
        })}
      </ul>
      <a href={paths.who} className="mt-3 inline-block py-3 text-brand underline">
        Thêm một bé
      </a>
      <div className="mt-2">
        {restoring === 'open' ? (
          <RestoreFile onDone={onRestored} />
        ) : restoring === 'ask' ? (
          <Gate onOpen={() => setRestoring('open')} />
        ) : (
          <button
            type="button"
            onClick={() => setRestoring('ask')}
            className="min-h-11 text-brand underline"
          >
            Thêm bé từ tệp sao lưu
          </button>
        )}
      </div>
    </section>
  );
}

type Step = 'ask' | 'forgot' | 'new-pin' | 'open';

/** The part of one child: closed until its grown-up opens it, and again after leaving. */
function ParentOf({
  child,
  toBackup,
  onRestored,
  onRemoved,
}: {
  child: Child;
  toBackup: boolean;
  onRestored: (message: string) => void;
  onRemoved: () => void;
}) {
  const [step, setStep] = useState<Step>('ask');
  /** When somebody else asked for a new code. */
  const [asked, setAsked] = useState(0);
  const open = () => {
    setAsked(cancelReset(child.id));
    // The first time: this is the moment to choose a code.
    setStep(lockOf(child.id) || toBackup ? 'open' : 'new-pin');
  };
  if (step === 'ask')
    return <Unlock child={child} onOpen={open} onForgot={() => setStep('forgot')} />;
  if (step === 'forgot')
    return (
      <ForgotPin child={child} onReset={() => setStep('new-pin')} onBack={() => setStep('ask')} />
    );
  if (step === 'new-pin')
    return (
      <PinForm
        child={child}
        onSaved={() => setStep('open')}
        onSkip={() => setStep('open')}
        skip={lockOf(child.id) ? 'Giữ mã cũ' : 'Để sau'}
      />
    );
  return (
    <>
      {asked > 0 && (
        <p role="status" className="mb-4 rounded-adult bg-sun-50 p-4">
          Lúc {dateAndTime(asked)} có người xin đặt lại mã của bé này. Yêu cầu đó đã được hủy vì mã
          cũ vẫn dùng được.
        </p>
      )}
      <Report
        child={child}
        toBackup={toBackup}
        onPin={() => setStep('new-pin')}
        onRestored={onRestored}
        onRemoved={onRemoved}
      />
    </>
  );
}

export function AdultPage({ toBackup = false }: { toBackup?: boolean }) {
  const { list } = useChildren();
  const [chosen, setChosen] = useState<string | null>(null);
  /** What came of opening a saved file. */
  const [notice, setNotice] = useState('');
  const showNotice = (message: string) => {
    setNotice(message);
    window.scrollTo(0, 0);
  };
  const child = list.length > 1 ? list.find((c) => c.id === chosen) : list[0];
  const back = 'flex size-12 items-center justify-center rounded-full bg-white shadow-sm';
  return (
    <div className="mx-auto max-w-2xl font-sans">
      <div className="mb-5 flex items-center gap-3">
        {child && list.length > 1 ? (
          <button
            type="button"
            onClick={() => setChosen(null)}
            aria-label="Chọn bé khác"
            className={back}
          >
            <ArrowLeft className="size-6" aria-hidden />
          </button>
        ) : (
          <a href={paths.home} aria-label="Quay lại" className={back}>
            <ArrowLeft className="size-6" aria-hidden />
          </a>
        )}
        <h1 className="min-w-0 truncate text-2xl font-bold">
          {child && list.length > 1 ? nameOf(child, list) : 'Góc người lớn'}
        </h1>
        <a href={paths.about} className="ml-auto shrink-0 py-3 text-brand underline">
          Giới thiệu
        </a>
      </div>
      <p role="status" className="mb-4 rounded-adult bg-success-50 p-4 font-bold empty:hidden">
        {notice}
      </p>
      {child ? (
        <ParentOf
          key={child.id}
          child={child}
          toBackup={toBackup}
          onRestored={showNotice}
          onRemoved={() => setChosen(null)}
        />
      ) : (
        <ChildList onChoose={setChosen} onRestored={showNotice} />
      )}
    </div>
  );
}
