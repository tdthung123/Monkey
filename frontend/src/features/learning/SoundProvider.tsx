import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { SoundContext, type Effect, type SoundApi } from './sound-context';

const MUTE_KEY = 'aikids.childMuted';

// Short tones made with Web Audio: no sound files to license or download.
const EFFECTS: Record<Effect, Array<[number, number]>> = {
  // [frequency Hz, start offset s]
  correct: [
    [523.25, 0],
    [659.25, 0.09],
    [783.99, 0.18],
  ],
  retry: [
    [392, 0],
    [349.23, 0.12],
  ],
  cheer: [
    [523.25, 0],
    [659.25, 0.1],
    [783.99, 0.2],
    [1046.5, 0.3],
  ],
  tap: [[660, 0]],
};

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Sound for child mode (doc 11): instructions read aloud, replay button, mute switch. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [muted, setMuted] = useState(readMuted);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ctx = useRef<AudioContext | null>(null);

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const say = useCallback(
    (text: string, audioUrl?: string | null) => {
      stop();
      if (muted) return;
      if (audioUrl) {
        const element = new Audio(audioUrl);
        audio.current = element;
        // Autoplay can be refused before the first tap; the replay button still works.
        Promise.resolve()
          .then(() => element.play())
          .catch(() => {});
        return;
      }
      if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const lang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN';
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 0.9;
      const voices = window.speechSynthesis.getVoices();
      const prefix = lang.slice(0, 2);
      // Prefer a voice installed on the device (text is not sent anywhere).
      utterance.voice =
        voices.find((v) => v.lang.startsWith(prefix) && v.localService) ??
        voices.find((v) => v.lang.startsWith(prefix)) ??
        null;
      window.speechSynthesis.speak(utterance);
    },
    [muted, stop, i18n],
  );

  const effect = useCallback(
    (kind: Effect) => {
      if (muted || typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx.current ??= new AudioCtx();
      const context = ctx.current;
      // iOS Safari starts the context suspended until a touch; this runs inside one.
      if (context.state === 'suspended') void context.resume();
      const now = context.currentTime;
      for (const [frequency, offset] of EFFECTS[kind]) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.25);
        osc.connect(gain).connect(context.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.3);
      }
    },
    [muted],
  );

  const toggleMuted = useCallback(() => {
    setMuted((value) => {
      const next = !value;
      try {
        localStorage.setItem(MUTE_KEY, next ? '1' : '0');
      } catch {
        // Private mode: the choice lasts for this page only.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (muted) stop();
  }, [muted, stop]);
  useEffect(() => () => stop(), [stop]);

  const value = useMemo<SoundApi>(
    () => ({ muted, toggleMuted, say, stop, effect }),
    [muted, toggleMuted, say, stop, effect],
  );
  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}
