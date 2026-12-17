import { createContext, useContext } from 'react';

export type Effect = 'correct' | 'retry' | 'cheer' | 'tap';

export interface SoundApi {
  muted: boolean;
  toggleMuted: () => void;
  /** Read an instruction: the recorded audio when there is one, else the device voice. */
  say: (text: string, audioUrl?: string | null) => void;
  stop: () => void;
  effect: (kind: Effect) => void;
}

const silent: SoundApi = {
  muted: true,
  toggleMuted: () => {},
  say: () => {},
  stop: () => {},
  effect: () => {},
};

export const SoundContext = createContext<SoundApi>(silent);

export function useSound(): SoundApi {
  return useContext(SoundContext);
}
