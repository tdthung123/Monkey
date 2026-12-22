import { children, onChildren, settingKey } from './profiles';
import { isMuted, isSpeaking, runningAudio } from './sound';

// A little music box, played note by note: nothing to download. The tune was made for this site,
// on the five notes of Vietnamese folk songs. Quiet while Mina speaks, silent during a round.
/** From when there was one setting for the device: holds for a child until its own is set. */
const SHARED = 'be-vui-hoc.music';
const BEAT_S = 0.42;
const LOUD = 0.05;
const AHEAD_S = 0.6;
const POLL_MS = 150;

/** C D E G A, over two octaves. */
const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
/** One character a beat: an index into NOTES, "." holds on. */
const TUNE =
  '5.7.8.7.5.4.3...4.5.7.5.4.3.2...3.5.4.3.2.1.0...2.3.4.5.7.5.5...' +
  '7.8.9.8.7.5.7...5.7.5.4.3.4.5...4.5.4.3.2.3.4...3.4.3.2.1.2.0...';
const BASS = [0, 3, 1, 0, 2, 4, 3, 0];
const BASS_EVERY = 8;

export function musicOf(id: string): boolean {
  try {
    return (localStorage.getItem(settingKey('music', id)) ?? localStorage.getItem(SHARED)) !== '0';
  } catch {
    return true;
  }
}
let on = musicOf(children().current);
onChildren(() => {
  on = musicOf(children().current);
});
export function setMusic(id: string, next: boolean) {
  try {
    localStorage.setItem(settingKey('music', id), next ? '1' : '0');
  } catch {
    // Lasts until the page is closed.
  }
  if (id === children().current) on = next;
}

/** Only where the child looks around: no music under a question, a toy or a story. */
export const hasMusic = (hash: string) =>
  /^(#\/?)?$|^#\/(topic|lessons|levels|stickers|who|house|garden|duo|daily|gift)(\/|$)/.test(
    hash,
  ) && !/^#\/(house|duo)\/./.test(hash);

function pluck(ctx: AudioContext, out: GainNode, hz: number, at: number, loud: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + 1.35);
}

/** Starts the music box; `quiet` tells when something else needs silence. */
export function playMusic(quiet: () => boolean) {
  let out: GainNode | null = null;
  let beat = 0;
  let due = 0;
  const timer = setInterval(() => {
    const ctx = runningAudio();
    if (!ctx) return;
    if (!out) {
      out = ctx.createGain();
      out.gain.value = 0;
      out.connect(ctx.destination);
    }
    const wanted =
      on && !isMuted() && !document.hidden && !quiet() && hasMusic(window.location.hash);
    out.gain.setTargetAtTime(wanted ? (isSpeaking() ? 0.25 : 1) : 0, ctx.currentTime, 0.12);
    if (!wanted) return;
    // After a silence, go on from here instead of catching up.
    if (due < ctx.currentTime) due = ctx.currentTime + 0.1;
    while (due < ctx.currentTime + AHEAD_S) {
      const note = TUNE[beat % TUNE.length];
      if (note !== '.') pluck(ctx, out, NOTES[Number(note)], due, LOUD);
      if (beat % BASS_EVERY === 0) {
        const bass = BASS[(beat / BASS_EVERY) % BASS.length];
        pluck(ctx, out, NOTES[bass] / 2, due, LOUD);
      }
      beat++;
      due += BEAT_S / 2;
    }
  }, POLL_MS);
  return () => clearInterval(timer);
}
