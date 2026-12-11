"use client";

const SFX_STORAGE_KEY = "lernraum-sfx";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(SFX_STORAGE_KEY) !== "false";
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? "true" : "false");
}

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported platforms
    }
  }
}

function playTone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startOffset?: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
  }
) {
  const startTime = ctx.currentTime + (opts.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? "triangle";
  osc.frequency.setValueAtTime(opts.freq, startTime);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.endFreq),
      startTime + opts.duration
    );
  }

  const peak = opts.gain ?? 0.14;
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(peak, startTime + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + opts.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + opts.duration + 0.02);
}

/** Crisp soft pop for tabs, umlaut chips, and UI buttons */
export function playTap() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 520, endFreq: 700, duration: 0.045, type: "triangle", gain: 0.08 });
}

/** Duolingo-style ascending pentatonic snap when placing a word tile */
export function playChipPlace(stepIndex = 0) {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  const freq = scale[Math.max(0, stepIndex) % scale.length];
  playTone(ctx, { freq, endFreq: freq * 1.03, duration: 0.085, type: "triangle", gain: 0.13 });
  playTone(ctx, {
    freq: freq * 2,
    duration: 0.06,
    startOffset: 0.005,
    type: "sine",
    gain: 0.04,
  });
  vibrate(8);
}

/** Gentle downward pluck when removing or resetting word chips */
export function playChipUndo() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 480, endFreq: 330, duration: 0.065, type: "triangle", gain: 0.09 });
}

/** Addictive Duolingo-style bright ascending chime on correct answer */
export function playCorrect() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  // C5 -> E5 -> G5 -> C6 overlapping chime
  playTone(ctx, { freq: 523.25, startOffset: 0, duration: 0.14, type: "triangle", gain: 0.14 });
  playTone(ctx, { freq: 659.25, startOffset: 0.065, duration: 0.15, type: "triangle", gain: 0.15 });
  playTone(ctx, { freq: 783.99, startOffset: 0.13, duration: 0.18, type: "sine", gain: 0.14 });
  playTone(ctx, { freq: 1046.5, startOffset: 0.19, duration: 0.28, type: "sine", gain: 0.12 });
  vibrate([12, 28, 18]);
}

/** Extra-rewarding sparkle chime for completing a 4/4 streak or 3/3 bucket */
export function playStreak() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
  notes.forEach((freq, i) => {
    playTone(ctx, {
      freq,
      startOffset: i * 0.055,
      duration: 0.24,
      type: i % 2 === 0 ? "triangle" : "sine",
      gain: 0.13,
    });
  });
  vibrate([15, 25, 15, 25, 22]);
}

/** Soft neutral cue for Stage 3 Yellow (5-10s "Benar tapi mikir") */
export function playYellow() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 440, startOffset: 0, duration: 0.11, type: "sine", gain: 0.1 });
  playTone(ctx, { freq: 493.88, startOffset: 0.11, duration: 0.14, type: "sine", gain: 0.1 });
  vibrate(15);
}

/** Warm muted low two-tone bonk on wrong answer (clear, not harsh) */
export function playWrong() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 245, endFreq: 215, startOffset: 0, duration: 0.11, type: "triangle", gain: 0.14 });
  playTone(ctx, { freq: 185, endFreq: 160, startOffset: 0.095, duration: 0.18, type: "triangle", gain: 0.14 });
  vibrate([35, 30, 35]);
}

/** Victory fanfare for Block, Stage, or Boss Fight completion */
export function playLevelComplete() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const sequence = [
    { freq: 523.25, offset: 0, dur: 0.12 },
    { freq: 659.25, offset: 0.09, dur: 0.12 },
    { freq: 783.99, offset: 0.18, dur: 0.12 },
    { freq: 1046.5, offset: 0.28, dur: 0.24 },
    { freq: 1318.51, offset: 0.36, dur: 0.36 },
  ];
  sequence.forEach((n) => {
    playTone(ctx, {
      freq: n.freq,
      startOffset: n.offset,
      duration: n.dur,
      type: "triangle",
      gain: 0.15,
    });
  });
  vibrate([18, 30, 18, 30, 40]);
}

export function playMicStart() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 580, endFreq: 860, duration: 0.09, type: "sine", gain: 0.1 });
  vibrate(10);
}

export function playMicStop() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 760, endFreq: 500, duration: 0.09, type: "sine", gain: 0.09 });
}

export function playMessagePop() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 620, endFreq: 820, duration: 0.075, type: "sine", gain: 0.09 });
}

export function playCurveballAlert() {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, { freq: 659.25, startOffset: 0, duration: 0.11, type: "triangle", gain: 0.14 });
  playTone(ctx, { freq: 987.77, startOffset: 0.11, duration: 0.22, type: "triangle", gain: 0.14 });
  vibrate([20, 40, 20]);
}
