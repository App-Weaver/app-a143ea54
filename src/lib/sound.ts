"use client";

const MUTE_KEY = "hallmark_hoax_muted";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

export function triggerHaptic(pattern: number | number[] = 15): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported platforms
  }
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = "triangle",
  gainPeak = 0.09,
  delayMs = 0,
) {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

export const sound = {
  tap() {
    playTone(587.33, 70, "sine", 0.06);
    triggerHaptic(10);
  },
  lockIn() {
    playTone(523.25, 90, "triangle", 0.08, 0);
    playTone(783.99, 140, "triangle", 0.09, 75);
    triggerHaptic([15, 30, 20]);
  },
  tick(urgent = false) {
    playTone(urgent ? 880 : 660, 45, "sine", urgent ? 0.07 : 0.035);
  },
  tallyStep(stepIndex: number) {
    // +1.5 semitones per step for ascending pitch excitement
    const baseFreq = 440 * Math.pow(2, (stepIndex * 1.5) / 12);
    playTone(Math.min(1760, baseFreq), 90, "triangle", 0.075);
  },
  revealImpact(isSuccess: boolean) {
    if (isSuccess) {
      playTone(523.25, 130, "triangle", 0.1, 0);
      playTone(659.25, 130, "triangle", 0.1, 80);
      playTone(783.99, 160, "triangle", 0.1, 160);
      playTone(1046.5, 320, "sine", 0.11, 240);
      triggerHaptic([20, 40, 35]);
    } else {
      playTone(392.0, 140, "sawtooth", 0.055, 0);
      playTone(349.23, 160, "sawtooth", 0.055, 110);
      playTone(293.66, 260, "triangle", 0.07, 220);
      triggerHaptic([35, 30, 35]);
    }
  },
  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 420 : 140, "triangle", 0.095, idx * 85);
    });
    triggerHaptic([25, 35, 25, 35, 50]);
  },
};
