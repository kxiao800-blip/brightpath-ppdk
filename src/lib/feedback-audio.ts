/**
 * Feedback sounds (PRD F4: every tap answers with audio + visual feedback in
 * under 100ms, preloaded). Tones are synthesised with Web Audio so there is
 * no network fetch and nothing to preload — the first gesture unlocks the
 * context and every later sound is immediate.
 *
 * This module is feedback-only. TTS (PRD F4 engine ②, T6.1) lives in its own
 * module and shares no code with this one.
 */

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctor) return null;
    try {
      context = new Ctor({ latencyHint: "interactive" });
    } catch {
      // A device with no available audio output must still accept answers.
      return null;
    }
  }
  if (context.state === "suspended") void context.resume().catch(() => undefined);
  return context;
}

/** Call on the first user gesture so audio is unlocked for the session. */
export function unlockAudio(): void {
  getContext();
}

function tone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  peak: number,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** Two bright ascending notes — correct answer. */
export function playCorrect(): void {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, 659, 0, 0.14, "sine", 0.18); // E5
  tone(ctx, 880, 0.11, 0.18, "sine", 0.16); // A5
}

/** One soft low note — gentle, never harsh (PRD F4 no punishment). */
export function playWrong(): void {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, 262, 0, 0.2, "triangle", 0.12); // C4
}

/** Little arpeggio when an activity is finished (PRD F5). */
export function playCheer(): void {
  const ctx = getContext();
  if (!ctx) return;
  tone(ctx, 523, 0, 0.14, "sine", 0.16); // C5
  tone(ctx, 659, 0.12, 0.14, "sine", 0.16); // E5
  tone(ctx, 784, 0.24, 0.14, "sine", 0.16); // G5
  tone(ctx, 1047, 0.36, 0.3, "sine", 0.18); // C6
}
