import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { LESSONS, TOPICS } from './content/lessons';
import { paths } from './route';
import { clearProgress, levelKey, useProgress } from './store';

function Gate({ onOpen }: { onOpen: () => void }) {
  const [[a, b]] = useState(() => [6, 6].map((n) => n + Math.floor(Math.random() * 4)));
  const [wrong, setWrong] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answer = new FormData(event.currentTarget).get('answer');
    if (Number(answer) === a * b) onOpen();
    else setWrong(true);
  };
  return (
    <form onSubmit={submit} className="flex flex-col items-start gap-3">
      <label htmlFor="answer" className="text-lg">
        Phần này dành cho người lớn. {a} × {b} bằng bao nhiêu?
      </label>
      <div className="flex gap-3">
        <input
          id="answer"
          name="answer"
          inputMode="numeric"
          autoComplete="off"
          className="h-12 w-28 rounded-adult border-2 border-line bg-white px-3 text-xl"
        />
        <button type="submit" className="h-12 rounded-adult bg-brand px-6 font-bold text-white">
          Mở
        </button>
      </div>
      <p aria-live="polite" className="min-h-6 text-warning">
        {wrong ? 'Chưa đúng, mời thử lại.' : ''}
      </p>
    </form>
  );
}

function Report() {
  const progress = useProgress();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-adult bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold">Kết quả của cháu</h2>
        <p className="mt-1 text-ink-soft">
          Đã học {progress.days.length} ngày. Cột “Đúng ngay” là số câu cháu làm đúng ở lần chạm đầu
          tiên, tính cho lần chơi gần nhất.
        </p>
        {Object.keys(progress.done).length === 0 && <p className="mt-3">Cháu chưa chơi bài nào.</p>}
        {[...TOPICS, { id: 'vietnam', name: 'Mina du lịch Việt Nam' }].map((topic) => {
          const rows = LESSONS.filter((l) => l.topic === topic.id).flatMap((l) =>
            Array.from({ length: l.levels }, (_, i) => ({
              name: l.levels > 1 ? `${l.title}, màn ${i + 1}` : l.title,
              record: progress.done[levelKey(l.id, i + 1)],
            })).filter((r) => r.record),
          );
          if (!rows.length) return null;
          return (
            <table key={topic.id} className="mt-4 w-full text-left">
              <caption className="text-left text-lg font-bold">{topic.name}</caption>
              <thead className="text-sm text-ink-soft">
                <tr>
                  <th className="py-1 font-normal">Bài</th>
                  <th className="px-2 font-normal">Đúng ngay</th>
                  <th className="font-normal">Số lần chơi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ name, record }) => (
                  <tr key={name} className="border-t border-line">
                    <td className="py-2">{name}</td>
                    <td className="px-2">
                      {record.questions ? `${record.firstTry}/${record.questions}` : '–'}
                    </td>
                    <td>{record.times}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        })}
      </section>

      <section className="rounded-adult bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold">Đưa ra màn hình chính</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>iPhone, iPad: mở bằng Safari, bấm nút Chia sẻ, chọn “Thêm vào MH chính”.</li>
          <li>Android: mở bằng Chrome, bấm dấu ba chấm, chọn “Thêm vào màn hình chính”.</li>
        </ul>
        <p className="mt-2">
          Trên iPhone và iPad nên làm bước này trước khi cho cháu chơi. Safari có thể tự xóa tiến độ
          nếu trang không được mở trong 7 ngày, còn biểu tượng ngoài màn hình chính thì không bị.
          Sau lần mở đầu tiên có mạng, trang chơi được cả khi mất mạng.
        </p>
      </section>

      <section className="rounded-adult bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold">Dữ liệu</h2>
        <p className="mt-1">
          Tiến độ chỉ nằm trên máy này và không gửi đi đâu. Đổi máy hoặc xóa dữ liệu trình duyệt thì
          cháu bắt đầu lại từ đầu.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          {confirming ? (
            <>
              <button
                type="button"
                onClick={() => {
                  clearProgress();
                  setConfirming(false);
                }}
                className="min-h-12 rounded-adult bg-danger px-5 font-bold text-white"
              >
                Xóa hết, không lấy lại được
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-12 rounded-adult border-2 border-line px-5 font-bold"
              >
                Giữ lại
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="min-h-12 rounded-adult border-2 border-danger px-5 font-bold text-danger"
            >
              Xóa tiến độ, chơi lại từ đầu
            </button>
          )}
        </div>
      </section>

      <section className="text-sm text-ink-soft">
        <h2 className="font-bold">Nguồn</h2>
        <p>
          Chủ đề bài học theo Chương trình giáo dục mầm non (01/VBHN-BGDĐT). Các câu hỏi chưa được
          giáo viên mầm non duyệt. Truyện kể ngắn dựa theo truyền thuyết và đồng dao Việt Nam, đã
          rút gọn cho bé. Hình: Fluent Emoji của Microsoft (giấy phép MIT) và hình tự vẽ. Giọng đọc:
          máy đọc Piper, huấn luyện từ bộ dữ liệu VAIS-1000 (giấy phép CC BY 4.0).
        </p>
      </section>
    </div>
  );
}

export function AdultPage() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mx-auto max-w-2xl font-sans">
      <div className="mb-5 flex items-center gap-3">
        <a
          href={paths.home}
          aria-label="Quay lại"
          className="flex size-12 items-center justify-center rounded-full bg-white shadow-sm"
        >
          <ArrowLeft className="size-6" aria-hidden />
        </a>
        <h1 className="text-2xl font-bold">Góc người lớn</h1>
      </div>
      {open ? <Report /> : <Gate onOpen={() => setOpen(true)} />}
    </div>
  );
}
