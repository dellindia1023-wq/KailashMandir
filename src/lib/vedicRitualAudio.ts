import type { VedicRitualStep } from "@/lib/vedicRitualSteps";

let activeBellTimer: number | null = null;
let activeBellCtx: AudioContext | null = null;
let activeDamruTimer: number | null = null;
let activeDamruCtx: AudioContext | null = null;
let activeShankhCtx: AudioContext | null = null;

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
 * Synthesizes auspicious Panchjanya Shankhnaad (Conch Shell) sacred resonance.
 */
export function playShankhAudio(durationMs = 3800): void {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    stopActiveShankh();
    const ctx = new AudioCtx();
    activeShankhCtx = ctx;
    const now = ctx.currentTime;
    const durSec = Math.max(1.8, durationMs / 1000);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.24, now + 0.35);
    master.gain.setValueAtTime(0.22, now + durSec - 0.8);
    master.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    master.connect(ctx.destination);

    // Warm conch brass harmonics with subtle breath vibrato
    const vibrato = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibrato.frequency.setValueAtTime(5.2, now);
    vibGain.gain.setValueAtTime(3.2, now);
    vibrato.connect(vibGain);
    vibrato.start(now);
    vibrato.stop(now + durSec + 0.05);

    [220, 440, 660].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      vibGain.connect(osc.frequency);
      g.gain.setValueAtTime(idx === 0 ? 0.35 : 0.22 / idx, now);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + durSec + 0.05);
    });

    window.setTimeout(() => stopActiveShankh(), durationMs + 150);
  } catch {
    // Silent browser fallback
  }
}

/**
 * Plays authentic bronze temple bell harmonic partials.
 * When durationMs > 2000 (e.g. 10500ms on user click), strikes rhythmically for the full duration.
 */
export function playGhantaBellAudio(durationMs = 1900): void {
  if (typeof window === "undefined") return;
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
}

/**
 * Synthesizes authentic rhythmic Shiv Damru percussion ("dug-dug-dug-dug").
 * When durationMs > 2000 (e.g. 10500ms on user click), plays continuously for 10+ seconds.
 */
export function playDamruBeatAudio(durationMs = 1100): void {
  if (typeof window === "undefined") return;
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

  private pickNaturalPanditVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    if (!voices || voices.length === 0) return null;
    const score = (v: SpeechSynthesisVoice) => {
      const lang = (v.lang || "").toLowerCase();
      const name = (v.name || "").toLowerCase();
      let pts = 0;
      if (lang === "hi-in" || lang.startsWith("hi")) pts += 120;
      else if (lang === "en-in") pts += 70;
      if (name.includes("natural") || name.includes("neural") || name.includes("online")) pts += 50;
      if (name.includes("swara") || name.includes("madhur") || name.includes("google") || name.includes("lekha")) pts += 40;
      if (name.includes("prabhat") || name.includes("neerja") || name.includes("heera")) pts += 25;
      return pts;
    };
    const sorted = [...voices].sort((a, b) => score(b) - score(a));
    const best = sorted[0];
    return best && score(best) > 0 ? best : null;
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
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("km:other-audio-play", { detail: { source: "vedic-step" } })
      );
    }
    if (typeof options?.muted === "boolean") {
      this.muted = options.muted;
    }

    // 1. Dedicated Pandit Ji CMS MP3 Track when configured -> crisp pure chant without oscillator/TTS clash
    if (options?.customTrackUrl) {
      try {
        const audio = new Audio(options.customTrackUrl);
        audio.loop = true;
        audio.volume = 0.85;
        audio.muted = this.muted;
        this.htmlAudioEl = audio;
        void audio.play().catch(() => {});
        this.playInstrumentBeatLoop(step, options?.onInstrumentPulse);
        return;
      } catch {
        // Fallback cleanly below if audio URL fails
      }
    }

    // 2. Soft Acoustic Vedic Tanpura + Raga Swara Bed (quiet enough for clear mantra voice)
    if (typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const master = ctx.createGain();
          master.gain.setValueAtTime(this.muted ? 0.0001 : 0.032, ctx.currentTime);
          master.connect(ctx.destination);

          const baseFreq = step.acoustic.droneHz;
          // Sa - Pa - upper Sa Tanpura triad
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
              g.gain.setValueAtTime(0.18, now);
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

    // 3. Natural Indian Sanskrit / Hindi Mantra Speech Fallback (Devanagari on hi-IN voices for authentic pronunciation)
    if (
      !this.muted &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
    ) {
      try {
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const preferredVoice = this.pickNaturalPanditVoice(voices);
        const useDevanagari = !preferredVoice || (preferredVoice.lang || "").toLowerCase().startsWith("hi");
        const chantText = useDevanagari ? step.sanskritMantra : step.chantSpeechText;
        const utter = new SpeechSynthesisUtterance(chantText);
        if (preferredVoice) {
          utter.voice = preferredVoice;
          utter.lang = preferredVoice.lang;
        } else {
          utter.lang = "hi-IN";
        }
        utter.rate = 0.72;
        utter.pitch = 0.88;
        utter.volume = 0.96;
        window.speechSynthesis.speak(utter);
      } catch {
        // Silent fallback on devices without SpeechSynthesis voices
      }
    }

    // 4. During Maha Aarti (Step 14), softly ring Ghanta & Damru rhythmically
    this.playInstrumentBeatLoop(step, options?.onInstrumentPulse);
  }
}
