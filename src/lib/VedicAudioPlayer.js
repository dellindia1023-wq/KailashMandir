/**
 * Gapless Pure Vedic Sanskrit & Temple Instrument HTML5 Audio Player.
 * Zero robotic window.speechSynthesis fallback: either plays real studio MP3s from
 * /public/audio/ (or Admin CMS URLs) or runs a gentle acoustic harmonic pulse while
 * emitting a clean visual "मंत्र पाठ जारी है..." indicator.
 */

export const STEP_AUDIO_DEFAULT_PATHS = {
  1: "/audio/step-1-jal.mp3",
  2: "/audio/step-2-doodh.mp3",
  3: "/audio/step-3-dahi.mp3",
  4: "/audio/step-4-ghee.mp3",
  5: "/audio/step-5-shahad.mp3",
  6: "/audio/step-6-sharkara.mp3",
  7: "/audio/step-7-gangajal.mp3",
  8: "/audio/step-8-itra.mp3",
  9: "/audio/step-9-chandan.mp3",
  10: "/audio/step-10-lal-chandan.mp3",
  11: "/audio/step-11-bilvapatra.mp3",
  12: "/audio/step-12-pushpa-mala.mp3",
  13: "/audio/step-13-prashad.mp3",
  14: "/audio/step-14-maha-aarti.mp3",
};

export const INSTRUMENT_AUDIO_PATHS = {
  shankh: "/audio/shankh.ogg",
  bell: "/audio/bell.ogg",
  ghanti: "/audio/bell.ogg",
  manjira: "/audio/manjira.ogg",
  nagada: "/audio/nagada.ogg",
  damru: "/audio/damru.ogg",
};

export const DEITY_AUDIO_DEFAULT_PATHS = {
  "kailash-mahadev": "/audio/mantra-mahadev.mp3",
  "maa-laxmi": "/audio/mantra-laxmi.mp3",
  "ganesh-ji": "/audio/mantra-ganesh.mp3",
  "hanuman-ji": "/audio/mantra-hanuman.mp3",
  "shubh-mantra": "/audio/shubh-mantra.mp3",
};

export class VedicAudioPlayer {
  constructor() {
    this.primaryAudio = null;
    this.instrumentAudio = null;
    this.muted = false;
    this.onVisualStatus = null;
    this.activeUrl = null;
    this.isPlaying = false;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.primaryAudio) {
      this.primaryAudio.muted = this.muted;
    }
    if (this.instrumentAudio) {
      this.instrumentAudio.muted = this.muted;
    }
  }

  setStatusListener(fn) {
    this.onVisualStatus = typeof fn === "function" ? fn : null;
  }

  stop() {
    this.isPlaying = false;
    this.activeUrl = null;
    if (this.primaryAudio) {
      try {
        this.primaryAudio.pause();
        this.primaryAudio.currentTime = 0;
        this.primaryAudio.removeAttribute("src");
        this.primaryAudio.load();
      } catch {
        // ignore audio cleanup error
      }
      this.primaryAudio = null;
    }
  }

  stopInstrument() {
    if (this.instrumentAudio) {
      try {
        this.instrumentAudio.pause();
        this.instrumentAudio.currentTime = 0;
        this.instrumentAudio.removeAttribute("src");
        this.instrumentAudio.load();
      } catch {
        // ignore
      }
      this.instrumentAudio = null;
    }
  }

  async playTrack(url, { loop = true, volume = 0.85, fallbackStatus = "मंत्र पाठ जारी है..." } = {}) {
    this.stop();
    if (!url || typeof Audio === "undefined") {
      this.onVisualStatus?.(fallbackStatus);
      return false;
    }

    try {
      const audio = new Audio(url);
      audio.loop = loop;
      audio.volume = volume;
      audio.muted = this.muted;
      audio.preload = "auto";
      this.primaryAudio = audio;
      this.activeUrl = url;

      let resolved = false;
      return await new Promise((resolve) => {
        const failQuietly = () => {
          if (resolved) return;
          resolved = true;
          this.isPlaying = false;
          this.onVisualStatus?.(fallbackStatus);
          resolve(false);
        };

        audio.addEventListener("error", failQuietly, { once: true });
        audio
          .play()
          .then(() => {
            if (resolved) return;
            resolved = true;
            this.isPlaying = true;
            resolve(true);
          })
          .catch(failQuietly);
      });
    } catch {
      this.onVisualStatus?.(fallbackStatus);
      return false;
    }
  }

  async playInstrument(instrumentKey, customUrl = null, onSynthFallback = null, durationMs = 4500) {
    const resolvedUrl = customUrl || INSTRUMENT_AUDIO_PATHS[instrumentKey];
    if (!resolvedUrl || typeof Audio === "undefined") {
      if (!this.muted && typeof onSynthFallback === "function") onSynthFallback();
      return false;
    }
    this.stopInstrument();
    if (this._instStopTimer) {
      window.clearTimeout(this._instStopTimer);
      this._instStopTimer = null;
    }
    try {
      const audio = new Audio(resolvedUrl);
      audio.volume = 0.92;
      audio.muted = this.muted;
      this.instrumentAudio = audio;
      await audio.play();
      if (durationMs > 0) {
        this._instStopTimer = window.setTimeout(() => {
          this.stopInstrument();
        }, durationMs);
      }
      return true;
    } catch {
      if (!this.muted && typeof onSynthFallback === "function") onSynthFallback();
      return false;
    }
  }
}

export default VedicAudioPlayer;
