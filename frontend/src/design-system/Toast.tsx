import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/cn';

import { ToastContext, type ToastInput, type ToastTone } from './toast-context';

type ToastItem = { id: number; tone: ToastTone; message: string };

const DURATION_MS = 5000;
const MAX_VISIBLE = 3;

const tones: Record<ToastTone, { box: string; Icon: typeof Info }> = {
  success: { box: 'border-success/30 text-success', Icon: CheckCircle2 },
  danger: { box: 'border-danger/30 text-danger', Icon: AlertCircle },
  info: { box: 'border-brand/30 text-brand', Icon: Info },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    ({ tone = 'info', message }: ToastInput) => {
      const id = nextId.current++;
      setItems((list) => [...list, { id, tone, message }].slice(-MAX_VISIBLE));
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DURATION_MS),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end"
      >
        {items.map(({ id, tone, message }) => {
          const { box, Icon } = tones[tone];
          return (
            <div
              key={id}
              role={tone === 'danger' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-adult border bg-white p-3 shadow-lg',
                'animate-[toast-in_200ms_ease-out]',
                box,
              )}
            >
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <p className="flex-1 text-sm text-ink">{message}</p>
              <button
                type="button"
                onClick={() => dismiss(id)}
                aria-label={t('common.close')}
                className="-m-2 flex size-11 shrink-0 items-center justify-center text-ink-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
