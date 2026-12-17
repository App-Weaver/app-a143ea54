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
    // Subtle sleigh-bell sparkle shimmer
    playTone(2349.32, 75, "sine", 0.025, 65);
    playTone(3135.96, 90, "sine", 0.02, 95);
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
  voteStamp(votesOnSameOption: number) {
    const level = Math.max(1, votesOnSameOption);
    const intensity = Math.min(1, (level - 1) / 4);

    if (!isSoundMuted()) {
      const ctx = getAudioContext();
      if (ctx) {
        const now = ctx.currentTime;

        // Percussive stamp thump whose punch grows with stacked votes on the same option
        const thumpOsc = ctx.createOscillator();
        const thumpGain = ctx.createGain();
        thumpOsc.type = "sine";
        thumpOsc.frequency.setValueAtTime(145 + (level - 1) * 16, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(56, now + 0.085);
        thumpGain.gain.setValueAtTime(0.0001, now);
        thumpGain.gain.exponentialRampToValueAtTime(0.065 + intensity * 0.105, now + 0.01);
        thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1 + intensity * 0.04);
        thumpOsc.connect(thumpGain);
        thumpGain.connect(ctx.destination);
        thumpOsc.start(now);
        thumpOsc.stop(now + 0.16);
      }

      // Ascending pitch (+2 semitones per stacked vote) and louder, richer harmonics
      const mainFreq = Math.min(1568, 349.23 * Math.pow(2, ((level - 1) * 2) / 12));
      const mainGain = Math.min(0.16, 0.065 + (level - 1) * 0.024);
      const mainDur = 95 + Math.min(90, (level - 1) * 20);
      playTone(mainFreq, mainDur, level >= 3 ? "sawtooth" : "triangle", mainGain * (level >= 3 ? 0.72 : 1), 0);

      if (level >= 2) {
        playTone(mainFreq * 1.5, mainDur + 30, "triangle", Math.min(0.11, 0.04 + (level - 2) * 0.022), 18);
      }
      if (level >= 3) {
        playTone(mainFreq * 2, mainDur + 50, "sine", Math.min(0.1, 0.045 + (level - 3) * 0.02), 32);
      }
    }

    triggerHaptic(Math.min(40, 12 + (level - 1) * 7));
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
    // Festive miniature "Jingle Bells" glockenspiel motif + sleigh bells!
    const motif: [number, number, number][] = [
      [659.25, 110, 0],
      [659.25, 110, 125],
      [659.25, 220, 250],
      [659.25, 110, 480],
      [783.99, 110, 600],
      [523.25, 130, 720],
      [587.33, 110, 855],
      [659.25, 360, 975],
    ];
    motif.forEach(([freq, dur, delay]) => {
      playTone(freq, dur, "triangle", 0.09, delay);
      playTone(freq * 2, dur * 0.7, "sine", 0.03, delay + 10);
    });
    playTone(2637.02, 120, "sine", 0.025, 980);
    playTone(3135.96, 160, "sine", 0.022, 1040);
    triggerHaptic([25, 35, 25, 35, 50]);
  },
};
