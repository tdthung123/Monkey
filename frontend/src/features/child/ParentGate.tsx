import { Delete, Lock } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/design-system';
import { HOME_BY_ROLE, useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/cn';
import { toApiError } from '@/services/api/errors';

const MAX_PIN = 6;
const MIN_PIN = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** S-50: large keypad for the parent PIN; exits child mode with fresh parent tokens. */
export function ParentGate({ onCancel }: { onCancel?: () => void }) {
  const { t } = useTranslation();
  const { exitChildMode, abandonChildMode } = useAuth();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const press = (digit: string) => {
    setError(null);
    setPin((value) => (value.length < MAX_PIN ? value + digit : value));
  };

  const submit = async () => {
    if (pin.length < MIN_PIN || busy) return;
    setBusy(true);
    try {
      const user = await exitChildMode(pin);
      navigate(HOME_BY_ROLE[user.role], { replace: true });
    } catch (err) {
      const apiError = toApiError(err);
      setError(apiError.fieldErrors().pin ?? apiError.message);
      setPin('');
      if (apiError.status === 401) {
        // The parent's login session ended (logout elsewhere, expiry): sign in again.
        abandonChildMode();
        navigate('/dang-nhap', { replace: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const keyBase =
    'flex min-h-16 min-w-16 items-center justify-center rounded-child font-bold shadow-sm ' +
    'active:scale-95 transition-transform duration-100 disabled:opacity-50';
  const keyClass = cn(keyBase, 'bg-white text-3xl text-ink hover:bg-sky-50');

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-5 px-4 py-6 font-sans">
      <div className="flex size-14 items-center justify-center rounded-full bg-sun text-ink">
        <Lock className="size-7" aria-hidden />
      </div>
      <div className="text-center">
        <h1 className="text-2xl font-bold">{t('gate.title')}</h1>
        <p className="mt-1 text-ink-soft">{t('gate.explain')}</p>
      </div>

      <div
        className="flex gap-3"
        role="img"
        aria-label={t('gate.digitsEntered', { count: pin.length })}
      >
        {Array.from({ length: MAX_PIN }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-4 rounded-full border-2 border-ink/40',
              i < pin.length && 'border-brand bg-brand',
              i >= MIN_PIN && i >= pin.length && 'opacity-40',
            )}
          />
        ))}
      </div>
      <p aria-live="polite" className="min-h-6 text-center text-sm font-semibold text-danger">
        {error}
      </p>

      <div className="grid w-full grid-cols-3 gap-3">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            className={keyClass}
            onClick={() => press(digit)}
            disabled={busy}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          className={keyClass}
          onClick={() => setPin((value) => value.slice(0, -1))}
          disabled={busy || pin.length === 0}
          aria-label={t('gate.delete')}
        >
          <Delete className="size-7" aria-hidden />
        </button>
        <button type="button" className={keyClass} onClick={() => press('0')} disabled={busy}>
          0
        </button>
        <button
          type="button"
          className={cn(keyBase, 'bg-brand text-xl text-white hover:bg-brand-dark')}
          onClick={submit}
          disabled={busy || pin.length < MIN_PIN}
        >
          {t('gate.ok')}
        </button>
      </div>

      <div className="flex w-full flex-col items-center gap-1">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t('gate.backToChild')}
          </Button>
        )}
        <Button
          variant="ghost"
          className="text-sm text-ink-soft"
          onClick={() => {
            abandonChildMode();
            navigate('/dang-nhap', { replace: true });
          }}
        >
          {t('gate.forgotPin')}
        </Button>
      </div>
    </div>
  );
}
