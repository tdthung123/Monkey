import { useState, type FormEvent } from 'react';

/** A question small children cannot answer. */
export function Gate({ onOpen }: { onOpen: () => void }) {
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
