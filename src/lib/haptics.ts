import { sounds } from "./sounds";

/**
 * Mobile Haptics & Taptic Engine Feedback System
 * Supports standard Navigator Vibration API + iOS Web Audio Micro-Impulse synthesis
 * for true native iOS feel across Safari, Chrome, and PWA environments.
 */

export type HapticStyle =
  | "selection"
  | "light"
  | "medium"
  | "heavy"
  | "longPress"
  | "success"
  | "warning"
  | "error";

class HapticsEngine {
  private audioCtx: AudioContext | null = null;
  private isAudioUnlocked = false;

  constructor() {
    if (typeof window !== "undefined") {
      const unlockAudio = () => {
        if (!this.isAudioUnlocked) {
          this.ensureAudioContext();
          this.isAudioUnlocked = true;
          window.removeEventListener("touchstart", unlockAudio);
          window.removeEventListener("pointerdown", unlockAudio);
        }
      };
      window.addEventListener("touchstart", unlockAudio, { passive: true });
      window.addEventListener("pointerdown", unlockAudio, { passive: true });
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    try {
      if (!this.audioCtx) {
        const AudioCtxClass =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtxClass) {
          this.audioCtx = new AudioCtxClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /**
   * Ultra-short physical sine impulse (5-20ms) calibrated to Apple's Taptic Engine feel.
   * Gives iPhones/iPads running Safari in web/PWA mode a physical mechanical click feeling.
   */
  private playTapticImpulse(freq: number, durationMs: number, volume: number) {
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx || ctx.state !== "running") return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      // Fast exponential ramp down mimics physical haptic motor decay
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch {
      // Audio fallback fail silently
    }
  }

  private vibrate(pattern: number | number[]) {
    if (typeof window !== "undefined" && "navigator" in window && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Restricted environment fail silently
      }
    }
  }

  /** Subtle picker/dock item touch (iOS selection click) */
  selection() {
    this.vibrate(8);
    this.playTapticImpulse(180, 10, 0.025);
    sounds.click();
  }

  /** Light tap (button, toggle switch) */
  light() {
    this.vibrate(12);
    this.playTapticImpulse(160, 12, 0.035);
    sounds.click();
  }

  /** Medium tap (card click, modal open) */
  medium() {
    this.vibrate(22);
    this.playTapticImpulse(140, 16, 0.05);
    sounds.click();
  }

  /** Heavy impact (destructive action, dock collapse) */
  heavy() {
    this.vibrate(35);
    this.playTapticImpulse(115, 22, 0.07);
    sounds.click();
  }

  /** Distinct dual-pulse for long-press trigger */
  longPress() {
    this.vibrate([25, 40, 20]);
    this.playTapticImpulse(125, 25, 0.065);
    setTimeout(() => {
      this.playTapticImpulse(190, 18, 0.05);
    }, 45);
    sounds.toggle();
  }

  /** Success notification burst */
  success() {
    this.vibrate([12, 35, 22]);
    this.playTapticImpulse(220, 15, 0.04);
    setTimeout(() => {
      this.playTapticImpulse(330, 20, 0.045);
    }, 40);
    sounds.success();
  }

  /** Warning alert */
  warning() {
    this.vibrate([30, 40, 30]);
    this.playTapticImpulse(110, 28, 0.06);
    sounds.warning();
  }

  /** Error alert */
  error() {
    this.vibrate([40, 50, 40, 50, 40]);
    this.playTapticImpulse(85, 35, 0.08);
    sounds.error();
  }

  trigger(style: HapticStyle = "light") {
    switch (style) {
      case "selection":
        this.selection();
        break;
      case "light":
        this.light();
        break;
      case "medium":
        this.medium();
        break;
      case "heavy":
        this.heavy();
        break;
      case "longPress":
        this.longPress();
        break;
      case "success":
        this.success();
        break;
      case "warning":
        this.warning();
        break;
      case "error":
        this.error();
        break;
      default:
        this.light();
    }
  }
}

export const haptics = new HapticsEngine();
