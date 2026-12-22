import { Play, Share2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { LESSONS, TOPICS } from './content/lessons';
import { STOPS } from './content/journey';
import { InstallHelp } from './InstallHelp';
import { Mina } from './Mina';
import { Picture } from './Picture';
import { paths } from './route';
import { goButton, sign, sunButton } from './styles';

const PROMISES = [
  ['wrapped-gift', 'Miễn phí', 'Không quảng cáo, không mua thêm gì trong trang.'],
  ['locked', 'Không cần tài khoản', 'Không hỏi email hay số điện thoại.'],
  ['house-with-garden', 'Dữ liệu ở lại trên máy', 'Tiến độ và tranh vẽ không gửi đi đâu.'],
  ['airplane', 'Chơi được khi mất mạng', 'Mở một lần có mạng, sau đó chơi ở đâu cũng được.'],
] as const;

const FEATURES = [
  ['non-la', 'Mina du lịch Việt Nam', `${STOPS.length} chặng từ Hà Giang tới Cà Mau.`],
  ['ferris-wheel', 'Khu vui chơi', 'Nấu ăn, câu cá, xây tháp, gõ nhịp cùng Mina.'],
  ['sunflower', 'Vườn của bé', 'Mỗi ngày tưới một lần, cây lớn dần.'],
  ['artist-palette', 'Góc vẽ', 'Bé vẽ rồi treo tranh trong nhà Mina.'],
  ['people-hugging', 'Chơi cùng bố mẹ', 'Diễn và đoán, trốn tìm, kéo co, vẽ chung.'],
  ['alarm-clock', 'Giờ nghỉ', 'Bố mẹ đặt giờ, tới lúc thì Mina đi ngủ.'],
] as const;

const QUESTIONS: Array<[string, ReactNode]> = [
  [
    'Bé chưa biết đọc có chơi được không?',
    'Được. Mọi câu hỏi đều được đọc thành tiếng. Bé bấm nút loa màu vàng để nghe lại.',
  ],
  [
    'Bé mấy tuổi thì hợp?',
    'Trang làm cho bé từ 3 đến 6 tuổi. Chọn tuổi của bé, Mina sẽ mời những bài hợp trước. Các bài khác vẫn mở.',
  ],
  [
    'Nhà có nhiều bé thì sao?',
    'Mỗi bé chọn một con vật và có kết quả riêng. Bấm hình tròn cạnh nút loa để đổi bé. Phụ huynh của từng bé có thể đặt mã riêng trong Góc người lớn.',
  ],
  [
    'Tôi xem bé học được gì ở đâu?',
    <>
      Trong <a href={paths.adult}>Góc người lớn</a>, nút hình ổ khóa. Ở đó cũng có giờ nghỉ, nhạc
      nền và giấy khen.
    </>,
  ],
  [
    'Tôi quên mã thì sao?',
    'Trong Góc người lớn, chọn bé rồi bấm “Quên mã?”. Một ngày sau, mở lại trên máy đó để đặt mã mới. Kết quả của bé vẫn còn.',
  ],
  [
    'Đổi máy thì kết quả của bé có mất không?',
    'Trong Góc người lớn có mục Sao lưu. Tạo tệp trên máy cũ, gửi sang máy mới, rồi chọn “Lấy lại từ tệp”. Nên sao lưu thỉnh thoảng, phòng khi trình duyệt bị xóa dữ liệu.',
  ],
  [
    'Ai soạn nội dung?',
    'Chủ đề dựa theo Chương trình giáo dục mầm non. Các câu hỏi chưa được giáo viên mầm non duyệt, và giọng đọc là giọng máy. Bố mẹ nên ngồi chơi cùng bé những lần đầu.',
  ],
  [
    'Trang có theo dõi bé không?',
    'Không có công cụ đếm hay theo dõi nào. Trang đặt trên GitHub Pages; như mọi nơi lưu trữ web, GitHub có thể ghi lại địa chỉ IP của máy truy cập.',
  ],
];

const box = 'rounded-child bg-white/95 p-5 shadow-lg shadow-black/10';

function ShareButton() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href.split('#')[0];
    try {
      if (navigator.share) await navigator.share({ title: 'Bé vui học cùng Mina', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // Closed without sharing.
    }
  };
  return (
    <button type="button" onClick={share} className={sunButton}>
      <Share2 className="size-7" aria-hidden />
      <span aria-live="polite">{copied ? 'Đã chép đường dẫn' : 'Gửi cho bạn bè'}</span>
    </button>
  );
}

/** For parents who come here for the first time. */
export function AboutPage() {
  const levels = LESSONS.reduce((sum, l) => sum + l.levels, 0);
  const play = (
    <a href={paths.home} className={goButton}>
      <Play className="size-8 fill-white" aria-hidden />
      Cho bé chơi ngay
    </a>
  );
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6 font-sans">
      <section className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <Mina className="w-36 shrink-0 drop-shadow-xl sm:w-52" />
        <div className={`${box} flex flex-col items-center gap-4 sm:items-start`}>
          <h1 className="font-child font-black text-3xl leading-tight text-brand-dark sm:text-4xl">
            Bé 3–6 tuổi vừa chơi vừa học cùng khỉ con Mina
          </h1>
          <p className="text-lg">
            {LESSONS.length} bài học và trò chơi bằng tiếng Việt, {levels} màn, có giọng đọc cho bé
            chưa biết chữ.
          </p>
          {play}
        </div>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2">
        {PROMISES.map(([icon, title, text]) => (
          <li key={title} className={`${box} flex items-center gap-4 p-4!`}>
            <Picture id={icon} className="size-14 shrink-0" />
            <span>
              <strong className="block text-lg">{title}</strong>
              {text}
            </span>
          </li>
        ))}
      </ul>

      <section className={box}>
        <h2 className="font-child font-black text-2xl">Bé học gì?</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TOPICS.map((topic) => (
            <li key={topic.id}>
              <a
                href={paths.topic(topic.id)}
                className="flex h-full flex-col items-center gap-2 rounded-2xl bg-sky-50 p-3 text-center font-bold"
              >
                <Picture id={topic.icon} className="size-14" />
                {topic.name}
                <span className="text-sm font-normal text-ink-soft">
                  {LESSONS.filter((l) => l.topic === topic.id).length} bài
                </span>
              </a>
            </li>
          ))}
        </ul>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {FEATURES.map(([icon, title, text]) => (
            <li key={title} className="flex items-center gap-3">
              <Picture id={icon} className="size-11 shrink-0" />
              <span>
                <strong>{title}.</strong> {text}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={box}>
        <h2 className="mb-2 font-child font-black text-2xl">Đưa ra màn hình chính</h2>
        <InstallHelp />
      </section>

      <section className={box}>
        <h2 className="font-child font-black text-2xl">Bố mẹ hay hỏi</h2>
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="border-b border-line py-2 last:border-0">
            <summary className="min-h-11 cursor-pointer content-center font-bold">
              {question}
            </summary>
            <p className="pb-2 [&_a]:text-brand [&_a]:underline">{answer}</p>
          </details>
        ))}
      </section>

      <div className="flex flex-wrap justify-center gap-4">
        {play}
        <ShareButton />
      </div>
    </article>
  );
}

/** At the end of the home page. */
export function AboutLink() {
  return (
    <footer className="flex justify-center pt-2">
      <a href={paths.about} className={`${sign} py-3! font-sans text-base font-bold underline`}>
        Dành cho bố mẹ: giới thiệu trang
      </a>
    </footer>
  );
}
