export const STEP_AUDIO_DEFAULT_PATHS: Record<number, string>;
export const INSTRUMENT_AUDIO_PATHS: Record<string, string>;
export const DEITY_AUDIO_DEFAULT_PATHS: Record<string, string>;

export class VedicAudioPlayer {
  primaryAudio: HTMLAudioElement | null;
  instrumentAudio: HTMLAudioElement | null;
  muted: boolean;
  onVisualStatus: ((msg: string) => void) | null;
  activeUrl: string | null;
  isPlaying: boolean;

  constructor();
  setMuted(muted: boolean): void;
  setStatusListener(fn: ((msg: string) => void) | null): void;
  stop(): void;
  stopInstrument(): void;
  playTrack(
    url: string | null | undefined,
    options?: {
      loop?: boolean;
      volume?: number;
      fallbackStatus?: string;
    }
  ): Promise<boolean>;
  playInstrument(
    instrumentKey: string,
    customUrl?: string | null,
    onSynthFallback?: (() => void) | null,
    durationMs?: number
  ): Promise<boolean>;
}

export default VedicAudioPlayer;
