import { useEffect, useState, type ComponentProps, type FormEvent } from 'react';

import { cn } from './cn';
import { Gate } from './Gate';
import {
  askReset,
  isPin,
  lockOf,
  mayReset,
  PIN_LENGTH,
  RESET_MS,
  setPin,
  tryPin,
  waitLeft,
} from './pin';
import { changeChild, type Child } from './profiles';

const field = 'h-12 rounded-adult border-2 border-line bg-white px-3';
const mainButton = 'min-h-12 rounded-adult bg-brand px-6 font-bold text-white disabled:opacity-50';
const plainButton = 'min-h-12 rounded-adult border-2 border-line bg-white px-5 font-bold';

export const dateAndTime = (ms: number) =>
  new Date(ms).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });

/** Not a password field: browsers would offer to save it and fill it in for the child. */
function PinInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      maxLength={PIN_LENGTH}
      required
      className={cn(field, 'w-32 text-center text-2xl tracking-[0.4em]', className)}
      style={{ WebkitTextSecurity: 'disc' } as ComponentProps<'input'>['style']}
      {...props}
    />
  );
}

/** Asks for the code of this child's grown-up, or for a sum when there is no code. */
export function Unlock({
  child,
  onOpen,
  onForgot,
}: {
  child: Child;
  onOpen: () => void;
  onForgot?: () => void;
}) {
  const lock = lockOf(child.id);
  const [wrong, setWrong] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const left = lock ? Math.ceil(waitLeft(lock, now) / 1000) : 0;
  useEffect(() => {
    if (!left) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [left]);

  if (!lock) return <Gate onOpen={onOpen} />;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const right = await tryPin(child.id, String(new FormData(form).get('pin')));
    if (right) return onOpen();
    form.reset();
    setWrong(true);
    setNow(Date.now());
  };
  return (
    <form onSubmit={submit} className="flex flex-col items-start gap-3">
      <label htmlFor="pin" className="text-lg">
        Mã của phụ huynh{child.name && ` bé ${child.name}`}
      </label>
      <div className="flex gap-3">
        <PinInput id="pin" name="pin" autoFocus />
        <button type="submit" disabled={left > 0} className={mainButton}>
          Mở
        </button>
      </div>
      <p aria-live="polite" className="min-h-6 text-warning">
        {left > 0
          ? `Sai nhiều lần quá, mời thử lại sau ${left} giây.`
          : wrong
            ? 'Mã chưa đúng, mời thử lại.'
            : ''}
      </p>
      {wrong && lock.hint && <p>Gợi ý: {lock.hint}</p>}
      {onForgot && (
        <button type="button" onClick={onForgot} className="min-h-11 text-brand underline">
          Quên mã?
        </button>
      )}
    </form>
  );
}

/** Chooses the code, the first time or a new one. */
export function PinForm({
  child,
  onSaved,
  onSkip,
  skip,
}: {
  child: Child;
  onSaved: () => void;
  onSkip: () => void;
  skip: string;
}) {
  const [problem, setProblem] = useState('');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const pin = text('pin');
    if (!isPin(pin)) return setProblem(`Mã gồm đúng ${PIN_LENGTH} chữ số.`);
    if (pin !== text('again')) return setProblem('Hai lần nhập chưa giống nhau.');
    if (text('hint').includes(pin))
      return setProblem('Gợi ý không nên chứa mã, vì ai cũng xem được.');
    if (!(await setPin(child.id, pin, text('hint'))))
      return setProblem('Trình duyệt này không cho lưu, nên chưa đặt được mã.');
    changeChild(child.id, { parent: text('parent') });
    onSaved();
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-adult bg-white p-4 shadow-sm">
      <div>
        <h2 className="text-xl font-bold">Đặt mã riêng{child.name && ` cho bé ${child.name}`}</h2>
        <p className="mt-1">
          Chỉ người có mã mới xem kết quả và đổi cài đặt của bé này. Các bé khác có mã riêng.
        </p>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1">
          Mã {PIN_LENGTH} chữ số
          <PinInput name="pin" />
        </label>
        <label className="flex flex-col gap-1">
          Nhập lại mã
          <PinInput name="again" />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        Phụ huynh là ai (không bắt buộc)
        <input
          name="parent"
          defaultValue={child.parent}
          maxLength={30}
          autoComplete="off"
          placeholder="Ví dụ: Mẹ Lan"
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        Gợi ý để nhớ mã (không bắt buộc, ai cũng xem được)
        <input name="hint" maxLength={60} autoComplete="off" className={field} />
      </label>
      <p aria-live="polite" className="text-warning empty:hidden">
        {problem}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={mainButton}>
          Lưu mã
        </button>
        <button type="button" onClick={onSkip} className={plainButton}>
          {skip}
        </button>
      </div>
      <p className="text-sm text-ink-soft">
        Mã lưu trên máy này để trẻ không tự vào, không phải khóa bảo mật. Mời chọn mã khác với mã
        ngân hàng hay mã mở điện thoại.
      </p>
    </form>
  );
}

/** A forgotten code: ask, come back a day later, choose a new one. The progress stays. */
export function ForgotPin({
  child,
  onReset,
  onBack,
}: {
  child: Child;
  onReset: () => void;
  onBack: () => void;
}) {
  const [lock, setLock] = useState(() => lockOf(child.id));
  const ready = !lock || mayReset(lock, Date.now());
  return (
    <section className="flex flex-col items-start gap-4 rounded-adult bg-white p-4 shadow-sm">
      <h2 className="text-xl font-bold">Quên mã</h2>
      {lock?.hint && <p>Gợi ý đã ghi: {lock.hint}</p>}
      {ready ? (
        <>
          <p>Đã đủ một ngày. Trả lời câu này rồi đặt mã mới, kết quả của bé vẫn còn nguyên.</p>
          <Gate onOpen={onReset} />
        </>
      ) : lock?.asked ? (
        <p>
          Đã nhận yêu cầu. Từ <strong>{dateAndTime(lock.asked + RESET_MS)}</strong>, mời mở lại
          trang này trên máy này để đặt mã mới. Bé vẫn chơi bình thường.
        </p>
      ) : (
        <>
          <p>
            Mã mới đặt được sau một ngày, kết quả của bé vẫn còn nguyên. Phải chờ vì nếu người khác
            bấm nút này, phụ huynh của bé sẽ kịp thấy và mở bằng mã cũ để hủy.
          </p>
          <Gate
            onOpen={() => {
              askReset(child.id);
              setLock(lockOf(child.id));
            }}
          />
        </>
      )}
      <button type="button" onClick={onBack} className={plainButton}>
        Nhập mã
      </button>
    </section>
  );
}
