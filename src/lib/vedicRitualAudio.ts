import type { VedicRitualStep } from "@/lib/vedicRitualSteps";
import {
  VedicAudioPlayer,
  STEP_AUDIO_DEFAULT_PATHS,
  INSTRUMENT_AUDIO_PATHS,
} from "@/lib/VedicAudioPlayer";

let activeBellTimer: number | null = null;
let activeBellCtx: AudioContext | null = null;
let activeDamruTimer: number | null = null;
let activeDamruCtx: AudioContext | null = null;
let activeShankhCtx: AudioContext | null = null;
const instrumentMp3Player = new VedicAudioPlayer();

function stopActiveBellLoop() {
  if (activeBellTimer !== null) {
    window.clearInterval(activeBellTimer);
    activeBellTimer = null;
  }
  if (activeBellCtx) {
    const closing = activeBellCtx;
    activeBellCtx = null;
    void closing.close().catch(() => {});
  }
}

function stopActiveDamruLoop() {
  if (activeDamruTimer !== null) {
    window.clearInterval(activeDamruTimer);
    activeDamruTimer = null;
  }
  if (activeDamruCtx) {
    const closing = activeDamruCtx;
    activeDamruCtx = null;
    void closing.close().catch(() => {});
  }
}

function stopActiveShankh() {
  if (activeShankhCtx) {
    const closing = activeShankhCtx;
    activeShankhCtx = null;
    void closing.close().catch(() => {});
  }
}

export function stopSacredInstrumentLoops(): void {
  if (typeof window === "undefined") return;
  stopActiveBellLoop();
  stopActiveDamruLoop();
  stopActiveShankh();
}

/**
 * Plays auspicious Panchjanya Shankhnaad (Conch Shell) sacred resonance.
 * Tries real MP3 (`/audio/shankh.mp3`) first, falling back to a warm filtered breath conch timbre
 * (sine + triangle formant through a bandpass resonator, free of harsh sawtooth horn buzz).
 */
export function playShankhAudio(durationMs = 3600): void {
  if (typeof window === "undefined") return;
  void instrumentMp3Player.playInstrument("shankh", INSTRUMENT_AUDIO_PATHS.shankh, () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      stopActiveShankh();
      const ctx = new AudioCtx();
      activeShankhCtx = ctx;
      const now = ctx.currentTime;
      const durSec = Math.max(2.0, durationMs / 1000);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.22, now + 0.45);
      master.gain.setValueAtTime(0.19, now + durSec - 0.9);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

      // Warm shell cavity resonant low-pass filter (removes metallic/horn harshness)
      const resonator = ctx.createBiquadFilter();
      resonator.type = "lowpass";
      resonator.frequency.setValueAtTime(920, now);
      resonator.Q.setValueAtTime(1.8, now);
      resonator.connect(master);
      master.connect(ctx.destination);

      // Gentle breath pitch vibrato
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibrato.frequency.setValueAtTime(4.2, now);
      vibGain.gain.setValueAtTime(2.6, now);
      vibrato.connect(vibGain);
      vibrato.start(now);
      vibrato.stop(now + durSec + 0.05);

      // Classic Panchjanya G#4 (~415 Hz) warm conch overtones with gentle opening attack scoop
      const partials = [
        { freq: 415, start: 372, type: "sine" as OscillatorType, gain: 0.55 },
        { freq: 830, start: 744, type: "triangle" as OscillatorType, gain: 0.16 },
        { freq: 1245, start: 1120, type: "sine" as OscillatorType, gain: 0.06 },
      ];

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(p.start, now);
        osc.frequency.exponentialRampToValueAtTime(p.freq, now + 0.42);
        vibGain.connect(osc.frequency);
        g.gain.setValueAtTime(p.gain, now);
        osc.connect(g);
        g.connect(resonator);
        osc.start(now);
        osc.stop(now + durSec + 0.05);
      });

      // Subtle conch air-breath hiss (band-passed noise)
      const bufferSize = Math.floor(ctx.sampleRate * durSec);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.12;
      }
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      const breathFilter = ctx.createBiquadFilter();
      breathFilter.type = "bandpass";
      breathFilter.frequency.setValueAtTime(780, now);
      breathFilter.Q.setValueAtTime(2.5, now);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.08, now);
      noiseSource.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(master);
      noiseSource.start(now);
      noiseSource.stop(now + durSec);

      window.setTimeout(() => stopActiveShankh(), durationMs + 150);
    } catch {
      // Silent browser fallback
    }
  });
}

/**
 * Plays real acoustic Temple Bell recording (`/audio/bell.ogg`) first,
 * with bronze temple bell harmonic partials fallback.
 */
export function playGhantaBellAudio(durationMs = 2600): void {
  if (typeof window === "undefined") return;
  void instrumentMp3Player.playInstrument("bell", INSTRUMENT_AUDIO_PATHS.bell, () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (durationMs > 2000) {
        stopActiveBellLoop();
      }
      const ctx = new AudioCtx();
      if (durationMs > 2000) {
        activeBellCtx = ctx;
      }

      const triggerChime = () => {
        if (ctx.state === "closed") return;
        const now = ctx.currentTime;
        [528, 1056, 1584, 2112].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(0.16 / (idx + 1), now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 1.9);
        });
      };

      triggerChime();

      if (durationMs > 2000) {
        const startedAt = Date.now();
        activeBellTimer = window.setInterval(() => {
          if (Date.now() - startedAt >= durationMs - 400) {
            stopActiveBellLoop();
            return;
          }
          triggerChime();
        }, 1700);
      } else {
        window.setTimeout(() => void ctx.close().catch(() => {}), 2200);
      }
    } catch {
      // Silent browser fallback
    }
  }, durationMs);
}

/**
 * Plays real acoustic Temple Drum / Dhak recording (`/audio/damru.ogg`) first,
 * falling back to rhythmic Shiv Damru percussion.
 */
export function playDamruBeatAudio(durationMs = 2800): void {
  if (typeof window === "undefined") return;
  void instrumentMp3Player.playInstrument("damru", INSTRUMENT_AUDIO_PATHS.damru, () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (durationMs > 2000) {
        stopActiveDamruLoop();
      }
      const ctx = new AudioCtx();
      if (durationMs > 2000) {
        activeDamruCtx = ctx;
      }

      const triggerPhrase = () => {
        if (ctx.state === "closed") return;
        const base = ctx.currentTime;
        const beats = [0, 0.13, 0.26, 0.39, 0.52, 0.66, 0.8, 0.94];
        beats.forEach((offset, idx) => {
          const t = base + offset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          const startPitch = idx % 2 === 0 ? 205 : 248;
          osc.frequency.setValueAtTime(startPitch, t);
          osc.frequency.exponentialRampToValueAtTime(84, t + 0.11);
          gain.gain.setValueAtTime(0.22, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.13);
        });
      };

      triggerPhrase();

      if (durationMs > 2000) {
        const startedAt = Date.now();
        activeDamruTimer = window.setInterval(() => {
          if (Date.now() - startedAt >= durationMs - 300) {
            stopActiveDamruLoop();
            return;
          }
          triggerPhrase();
        }, 1150);
      } else {
        window.setTimeout(() => void ctx.close().catch(() => {}), 1500);
      }
    } catch {
      // Silent browser fallback
    }
  }, durationMs);
}

/**
 * Plays sacred Manjira (cymbals) harmonic shimmer (MP3 first, calm WebAudio fallback).
 */
export function playManjiraAudio(): void {
  if (typeof window === "undefined") return;
  void instrumentMp3Player.playInstrument("manjira", INSTRUMENT_AUDIO_PATHS.manjira, () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [0, 0.28, 0.56].forEach((offset) => {
        [1760, 2640, 3520].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + offset);
          g.gain.setValueAtTime(0.08 / (idx + 1), now + offset);
          g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.45);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.5);
        });
      });
      window.setTimeout(() => void ctx.close().catch(() => {}), 1400);
    } catch {
      // silent fallback
    }
  });
}

/**
 * Plays ceremonial Temple Nagada drum beats (MP3 first, deep drum WebAudio fallback).
 */
export function playNagadaAudio(): void {
  if (typeof window === "undefined") return;
  void instrumentMp3Player.playInstrument("nagada", INSTRUMENT_AUDIO_PATHS.nagada, () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [0, 0.22, 0.44, 0.72].forEach((offset) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(125, now + offset);
        osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.2);
        g.gain.setValueAtTime(0.32, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.26);
      });
      window.setTimeout(() => void ctx.close().catch(() => {}), 1400);
    } catch {
      // silent fallback
    }
  });
}

/**
 * Synchronized Step Mantra Audio Engine (Zero Robotic English TTS):
 * Uses gapless HTML5 <audio> mapped to Admin CMS URLs or /public/audio/step-*.mp3,
 * failing silently to gentle acoustic Tanpura + "मंत्र पाठ जारी है..." indicator.
 */
export class VedicStepAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private chimeIntervalId: number | null = null;
  private instrumentIntervalId: number | null = null;
  private mp3Player: VedicAudioPlayer = new VedicAudioPlayer();
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.mp3Player.setMuted(muted);
    instrumentMp3Player.setMuted(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.06, this.ctx.currentTime);
    }
  }

  public stopPreviousTrack() {
    if (this.chimeIntervalId !== null) {
      window.clearInterval(this.chimeIntervalId);
      this.chimeIntervalId = null;
    }
    if (this.instrumentIntervalId !== null) {
      window.clearInterval(this.instrumentIntervalId);
      this.instrumentIntervalId = null;
    }

    this.activeOscs.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // ignore stopped oscillator
      }
    });
    this.activeOscs = [];

    if (this.ctx) {
      const closingCtx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      void closingCtx.close().catch(() => {});
    }

    this.mp3Player.stop();
  }

  private playInstrumentBeatLoop(step: VedicRitualStep, onInstrumentPulse?: () => void) {
    if (!step.acoustic.accompanyInstruments) return;
    const pulse = () => {
      if (!this.muted) {
        playGhantaBellAudio();
        window.setTimeout(() => playDamruBeatAudio(), 550);
      }
      onInstrumentPulse?.();
    };
    pulse();
    this.instrumentIntervalId = window.setInterval(pulse, 4200);
  }

  public playStepMantra(
    step: VedicRitualStep,
    options?: {
      customTrackUrl?: string | null;
      muted?: boolean;
      onInstrumentPulse?: () => void;
      onVisualStatus?: (statusMsg: string) => void;
    }
  ) {
    this.stopPreviousTrack();
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("km:other-audio-play", { detail: { source: "vedic-step" } })
      );
    }
    if (typeof options?.muted === "boolean") {
      this.setMuted(options.muted);
    }

    const stepFallbackUrl =
      (STEP_AUDIO_DEFAULT_PATHS as Record<number, string>)[step.stepNumber] || null;
    const trackUrl = options?.customTrackUrl || stepFallbackUrl;

    this.mp3Player.setStatusListener((msg) => {
      options?.onVisualStatus?.(msg);
      this.startCalmTanpuraBed(step);
    });

    if (trackUrl) {
      void this.mp3Player.playTrack(trackUrl, {
        loop: true,
        volume: 0.85,
        fallbackStatus: "मंत्र पाठ जारी है...",
      });
    } else {
      options?.onVisualStatus?.("मंत्र पाठ जारी है...");
      this.startCalmTanpuraBed(step);
    }

    // During Maha Aarti (Step 14), softly ring Ghanta & Damru rhythmically
    this.playInstrumentBeatLoop(step, options?.onInstrumentPulse);
  }

  private startCalmTanpuraBed(step: VedicRitualStep) {
    if (typeof window === "undefined" || this.ctx) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(this.muted ? 0.0001 : 0.035, ctx.currentTime);
      master.connect(ctx.destination);

      const baseFreq = step.acoustic.droneHz;
      [baseFreq, baseFreq * 1.5, baseFreq * 2].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 1 ? "triangle" : step.acoustic.timbre;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        g.gain.setValueAtTime(idx === 0 ? 0.35 : 0.16, ctx.currentTime);
        osc.connect(g);
        g.connect(master);
        osc.start();
        this.activeOscs.push(osc);
      });

      this.ctx = ctx;
      this.masterGain = master;

      let noteIdx = 0;
      const playSwaraNote = () => {
        if (!this.ctx || !this.masterGain || this.muted) return;
        try {
          const now = this.ctx.currentTime;
          const notes = step.acoustic.chimeNotesHz;
          const freq = notes[noteIdx % notes.length];
          noteIdx += 1;
          const osc = this.ctx.createOscillator();
          const g = this.createOscillatorGain(osc, freq, now);
          g.connect(this.masterGain);
        } catch {
          // ignore
        }
      };

      playSwaraNote();
      this.chimeIntervalId = window.setInterval(
        playSwaraNote,
        step.acoustic.chimeIntervalMs
      );
    } catch {
      // Awaiting gesture
    }
  }

  private createOscillatorGain(osc: OscillatorNode, freq: number, now: number) {
    const g = this.ctx!.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + 1.5);
    return g;
  }
}
