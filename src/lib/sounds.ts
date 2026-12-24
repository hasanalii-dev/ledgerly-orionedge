/**
 * Synthesized Web Audio UI Sound Engine for Capient
 * Zero external audio assets — crisp, subtle tactile chimes & micro-clicks.
 */

const SOUND_PREF_KEY = "capient_sound_enabled";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;

  constructor() {
    if (typeof window !== "undefined") {
      const unlock = () => {
        if (!this.unlocked) {
          this.getContext();
          this.unlocked = true;
          window.removeEventListener("pointerdown", unlock);
          window.removeEventListener("touchstart", unlock);
          window.removeEventListener("keydown", unlock);
        }
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("touchstart", unlock, { passive: true });
      window.addEventListener("keydown", unlock, { passive: true });
    }
  }

  isEnabled(): boolean {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== "false";
    } catch {
      return true;
    }
  }

  setEnabled(enabled: boolean) {
    try {
      localStorage.setItem(SOUND_PREF_KEY, enabled ? "true" : "false");
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationMs: number,
    volume: number,
    type: OscillatorType = "sine",
    delayMs = 0
  ) {
    if (!this.isEnabled()) return;
    try {
      const ctx = this.getContext();
      if (!ctx || ctx.state !== "running") return;

      const startTime = ctx.currentTime + delayMs / 1000;
      const endTime = startTime + durationMs / 1000;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startTime);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), endTime);
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(endTime + 0.01);
    } catch {
      // AudioContext not ready or restricted
    }
  }

  /** Crisp glass micro-tap for standard buttons and cards */
  click() {
    this.tone(860, 420, 22, 0.045, "triangle");
  }

  /** Smooth liquid pop for pill/tab switches */
  toggle() {
    this.tone(520, 820, 34, 0.042, "sine");
  }

  /** Warm ascending 2-note chime for completed saves/actions */
  success() {
    this.tone(587.33, 587.33, 85, 0.048, "sine", 0);
    this.tone(880, 880, 140, 0.052, "sine", 65);
  }

  /** Soft crystalline notification bell ping */
  notification() {
    this.tone(783.99, 783.99, 95, 0.045, "sine", 0);
    this.tone(1174.66, 1174.66, 150, 0.042, "sine", 70);
  }

  /** Subtle amber warning double-tap */
  warning() {
    this.tone(440, 440, 70, 0.045, "triangle", 0);
    this.tone(392, 349.23, 100, 0.045, "triangle", 85);
  }

  /** Muted low double-thud for errors */
  error() {
    this.tone(240, 175, 110, 0.055, "triangle", 0);
    this.tone(185, 130, 130, 0.05, "triangle", 95);
  }

  /** Crystalline ice-crack shimmer when frozen cards shatter on scroll */
  iceBreak() {
    this.tone(1850, 1120, 45, 0.035, "triangle", 0);
    this.tone(2400, 1480, 55, 0.030, "sine", 28);
    this.tone(1420, 860, 65, 0.025, "triangle", 55);
  }
}

export const sounds = new SoundEngine();
