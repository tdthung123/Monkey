import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'danger' | 'info';
export type ToastInput = { tone?: ToastTone; message: string };

export const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error('useToast must be used inside <ToastProvider>');
  return push;
}
