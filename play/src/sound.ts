import { useSyncExternalStore } from 'react';

import clips from './content/audio.json';

type Effect = 'correct' | 'retry' | 'cheer' | 'tap';

const MUTE_KEY = 'be-vui-hoc.muted';
const CLIPS = clips as Record<string, string>;

// Short tones made with Web Audio. [frequency Hz, start offset s]
const EFFECTS: Record<Effect, Array<[number, number]>> = {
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

let context: AudioContext | null = null;
let playing: AudioBufferSourceNode | null = null;
/** Grows with every say/stop; a clip that finishes loading late is dropped. */
let turn = 0;
const buffers = new Map<string, Promise<AudioBuffer>>();
const listeners = new Set<() => void>();

let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();

function audio(): AudioContext | null {
  if (!context) {
    if (typeof AudioContext === 'undefined') return null;
    context = new AudioContext();
    // Safari: play even when the ring/silent switch is on silent.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  }
  // Browsers start the context suspended until the first touch.
  if (context.state !== 'running') void context.resume().catch(() => {});
  return context;
}

/** For the music: only once a touch has let the page make sound. */
export const runningAudio = () => (context?.state === 'running' ? context : null);
export const isMuted = () => muted;
export const isSpeaking = () => playing !== null;

function load(ctx: AudioContext, file: string): Promise<AudioBuffer> {
  let buffer = buffers.get(file);
  if (!buffer) {
    buffer = fetch(`audio/${file}`)
      .then((r) => {
        if (!r.ok) throw new Error(`audio ${r.status}`);
        return r.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data));
    // A failed download may work next time.
    buffer.catch(() => buffers.delete(file));
    buffers.set(file, buffer);
  }
  return buffer;
}

/** The device's own Vietnamese voice, for the rare case a clip cannot be loaded. */
function speakWithDevice(text: string) {
  if (!('speechSynthesis' in window)) return;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('vi'));
  if (!voice) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'vi-VN';
  utterance.voice = voice;
  utterance.rate = 0.9;
  speechSynthesis.speak(utterance);
}

export function stop() {
  turn++;
  try {
    playing?.stop();
  } catch {
    // Already ended.
  }
  playing = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/**
 * Reads a sentence aloud, replacing whatever is being read. `after` delays it (seconds).
 * `onEnd` runs when it was read to the end; without sound, after about the same time.
 */
export function say(text: string, after = 0, onEnd?: () => void) {
  stop();
  const mine = turn;
  const ended = () => {
    if (mine === turn) onEnd?.();
  };
  const silently = () => {
    if (onEnd) setTimeout(ended, after * 1000 + 600 + text.length * 80);
  };
  if (muted) {
    silently();
    return;
  }
  const ctx = audio();
  const file = CLIPS[text];
  if (!ctx || !file) {
    speakWithDevice(text);
    silently();
    return;
  }
  if (onEnd && ctx.state !== 'running') {
    // The browser keeps quiet until the first touch: do not wait for a clip that never ends.
    silently();
    onEnd = undefined;
  }
  const due = ctx.currentTime + after;
  load(ctx, file)
    .then((buffer) => {
      if (mine !== turn) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      if (onEnd) source.onended = ended;
      source.start(Math.max(due, ctx.currentTime));
      playing = source;
      source.addEventListener('ended', () => {
        if (playing === source) playing = null;
      });
    })
    .catch(() => {
      if (mine !== turn) return;
      speakWithDevice(text);
      silently();
    });
}

export function effect(kind: Effect) {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const [frequency, offset] of EFFECTS[kind]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.3);
  }
}

/** One soft note, for the piano and the memory game. */
export function note(frequency: number) {
  if (muted) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.3, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.85);
}

/** Do re mi fa sol la si do. */
export const SCALE = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];

export function toggleMuted() {
  muted = !muted;
  if (muted) stop();
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // The choice lasts for this page only.
  }
  listeners.forEach((fn) => fn());
}

export function useSound() {
  const isMuted = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => muted,
  );
  return { muted: isMuted, toggleMuted, say, stop, effect, note };
}
