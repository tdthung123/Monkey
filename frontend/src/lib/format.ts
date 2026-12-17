import i18n from '@/i18n';

const locale = () => (i18n.resolvedLanguage === 'en' ? 'en-GB' : 'vi-VN');

export function formatDate(value: string | null | undefined): string {
  if (!value) return '–';
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '–';
  return new Date(value).toLocaleString(locale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Whole minutes, at least 1 when there was any time at all. */
export function minutesOf(ms: number): number {
  if (ms <= 0) return 0;
  return Math.max(1, Math.round(ms / 60000));
}

export function percent(correct: number | null, total: number | null): number | null {
  if (correct === null || total === null || total === 0) return null;
  return Math.round((correct / total) * 100);
}

/** Local calendar date as YYYY-MM-DD (the backend's date params). */
export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysAgo(days: number, from = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() - days);
  return isoDate(date);
}

/** Save a downloaded file (data export) without leaving the page. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
