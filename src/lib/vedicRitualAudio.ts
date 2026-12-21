import type { VedicRitualStep } from "@/lib/vedicRitualSteps";

/**
 * Plays authentic bronze temple bell harmonic partials
 */
export function playGhantaBellAudio(): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [528, 1056, 1584, 2112].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.16 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.95);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 2200);
  } catch {
    // Silent browser fallback
  }
}

/**
 * Synthesizes authentic rhythmic Shiv Damru percussion ("dug-dug-dug-dug")
 */
export function playDamruBeatAudio(): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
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
    window.setTimeout(() => void ctx.close().catch(() => {}), 1500);
  } catch {
    // Silent browser fallback
  }
}

/**
 * Synchronized Step Mantra Audio Engine:
 * Guarantees cleanly stopping the previous step's track before starting the new step's mantra.
 */
export class VedicStepAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private chimeIntervalId: number | null = null;
  private instrumentIntervalId: number | null = null;
  private htmlAudioEl: HTMLAudioElement | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.htmlAudioEl) {
      this.htmlAudioEl.muted = muted;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0.0001 : 0.09, this.ctx.currentTime);
    }
    if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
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

    if (this.htmlAudioEl) {
      try {
        this.htmlAudioEl.pause();
        this.htmlAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.htmlAudioEl = null;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public playStepMantra(
    step: VedicRitualStep,
    options?: {
      customTrackUrl?: string | null;
      muted?: boolean;
      onInstrumentPulse?: () => void;
    }
  ) {
    this.stopPreviousTrack();
    if (typeof options?.muted === "boolean") {
      this.muted = options.muted;
    }

    // 1. Custom Admin / step MP3 URL when provided
    if (options?.customTrackUrl) {
      try {
        const audio = new Audio(options.customTrackUrl);
        audio.loop = true;
        audio.volume = 0.5;
        audio.muted = this.muted;
        this.htmlAudioEl = audio;
        void audio.play().catch(() => {});
      } catch {
        // Fallback cleanly to synthesized Vedic soundscape below
      }
    }

    // 2. Step-specific Acoustic Vedic Tanpura + Raga Swara Arpeggio
    if (typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const master = ctx.createGain();
          master.gain.setValueAtTime(this.muted ? 0.0001 : 0.09, ctx.currentTime);
          master.connect(ctx.destination);

          const baseFreq = step.acoustic.droneHz;
          // Sa - Pa - upper Sa Tanpura triad
          [baseFreq, baseFreq * 1.5, baseFreq * 2].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === 1 ? "triangle" : step.acoustic.timbre;
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            g.gain.setValueAtTime(idx === 0 ? 0.45 : 0.22, ctx.currentTime);
            osc.connect(g);
            g.connect(master);
            osc.start();
            this.activeOscs.push(osc);
          });

          this.ctx = ctx;
          this.masterGain = master;

          // Step-tuned gentle swara manjira pulse
          let noteIdx = 0;
          const playSwaraNote = () => {
            if (!this.ctx || !this.masterGain || this.muted) return;
            try {
              const now = this.ctx.currentTime;
              const notes = step.acoustic.chimeNotesHz;
              const freq = notes[noteIdx % notes.length];
              noteIdx += 1;
              const osc = this.ctx.createOscillator();
              const g = this.ctx.createGain();
              osc.type = "sine";
              osc.frequency.setValueAtTime(freq, now);
              g.gain.setValueAtTime(0.28, now);
              g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
              osc.connect(g);
              g.connect(this.masterGain);
              osc.start(now);
              osc.stop(now + 1.5);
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
    }

    // 3. Dedicated Sanskrit Mantra Speech Track (when supported & unmuted)
    if (
      !this.muted &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
    ) {
      try {
        const utter = new SpeechSynthesisUtterance(step.chantSpeechText);
        utter.lang = "hi-IN";
        utter.rate = 0.78;
        utter.pitch = 0.92;
        utter.volume = 0.88;
        window.speechSynthesis.speak(utter);
      } catch {
        // Silent fallback on devices without SpeechSynthesis voices
      }
    }

    // 4. During Maha Aarti (Step 14), softly ring Ghanta & Damru rhythmically
    if (step.acoustic.accompanyInstruments) {
      const pulse = () => {
        if (!this.muted) {
          playGhantaBellAudio();
          window.setTimeout(() => playDamruBeatAudio(), 550);
        }
        options?.onInstrumentPulse?.();
      };
      pulse();
      this.instrumentIntervalId = window.setInterval(pulse, 4200);
    }
  }
}
