/**
 * Teaching TTS layer (T6.1, PRD F4 engine ② / §2 audio architecture).
 *
 * Two audio tracks exist and must stay separate:
 *   ① feedback sounds — Web Audio tones in `lib/feedback-audio.ts`, always
 *     immediate and never speech;
 *   ② teaching speech — this module, using the system voices (Web Speech API)
 *     for slow word reading, with prerecorded audio as the offline fallback.
 *
 * This file imports nothing from the feedback module and that module imports
 * nothing from here (architecture test enforces the split).
 *
 * Language rules (PRD §2):
 *   - English and Malay (ms-MY) only.
 *   - Malay content is never read with an English voice. If the device has no
 *     Malay voice we show install guidance and, when the content pack ships a
 *     prerecorded clip (`audioUrl`), play that instead.
 */

export type SpeechLanguage = "en" | "ms-MY";

/** Slow reading helps early readers follow each word (PRD F4). */
export const SLOW_RATE = 0.65;
export const NORMAL_RATE = 0.95;
export const REPEAT_PAUSE_MS = 450;

export interface VoiceLike {
  lang: string;
  name?: string;
  localService?: boolean;
}

export interface SpeechAvailability {
  /** Web Speech API present on this device. */
  supported: boolean;
  english: boolean;
  malay: boolean;
}

export interface SpeechStep {
  text: string;
  lang: SpeechLanguage;
  rate: number;
  /** Quiet gap before this step, so repeats do not run together. */
  pauseBeforeMs: number;
}

export interface SpeechPlan {
  steps: SpeechStep[];
  /** True when Malay text exists but no Malay voice is installed. */
  needsMalayInstall: boolean;
}

export interface SpeechPlanInput {
  textEn?: string | null;
  textMs?: string | null;
}

export interface SpeechPlanOptions {
  slow?: boolean;
  /** 1-3; every repeat replays the same language sequence. */
  repeat?: number;
}

/** Map a BCP-47 voice tag to one of the two teaching languages. */
export function normaliseLanguage(tag: string | null | undefined): SpeechLanguage | null {
  if (!tag) return null;
  const lower = tag.toLowerCase();
  if (lower.startsWith("ms")) return "ms-MY";
  if (lower.startsWith("en")) return "en";
  return null;
}

export function voiceAvailability(voices: VoiceLike[]): { english: boolean; malay: boolean } {
  let english = false;
  let malay = false;
  for (const voice of voices) {
    const language = normaliseLanguage(voice.lang);
    if (language === "en") english = true;
    if (language === "ms-MY") malay = true;
  }
  return { english, malay };
}

/** Pick the best voice for a language: exact region first, then same language. */
export function pickVoice<T extends VoiceLike>(voices: T[], language: SpeechLanguage): T | null {
  const tagged = voices.filter((voice) => normaliseLanguage(voice.lang) === language);
  if (tagged.length === 0) return null;
  const exact = tagged.find((voice) => voice.lang.toLowerCase() === language.toLowerCase());
  return exact ?? tagged[0];
}

/**
 * Build the utterance sequence for one prompt. Pure so the language rules are
 * unit-testable without a browser.
 *
 * Bilingual prompts read Malay first, then English, when both voices exist.
 * With no Malay voice the Malay text is skipped entirely (never read with an
 * English voice) and `needsMalayInstall` tells the UI to show guidance.
 */
export function buildSpeechPlan(
  input: SpeechPlanInput,
  availability: { english: boolean; malay: boolean },
  options: SpeechPlanOptions = {},
): SpeechPlan {
  const repeat = Math.min(Math.max(Math.trunc(options.repeat ?? 1), 1), 3);
  const rate = options.slow === false ? NORMAL_RATE : SLOW_RATE;
  const textEn = input.textEn?.trim() ?? "";
  const textMs = input.textMs?.trim() ?? "";
  const needsMalayInstall = textMs.length > 0 && !availability.malay;

  const steps: SpeechStep[] = [];
  for (let round = 0; round < repeat; round++) {
    if (textMs && availability.malay) {
      steps.push({
        text: textMs,
        lang: "ms-MY",
        rate,
        pauseBeforeMs: steps.length === 0 ? 0 : REPEAT_PAUSE_MS,
      });
    }
    if (textEn && availability.english) {
      steps.push({
        text: textEn,
        lang: "en",
        rate,
        pauseBeforeMs: steps.length === 0 ? 0 : REPEAT_PAUSE_MS,
      });
    }
  }

  return { steps, needsMalayInstall };
}

/** Adult-facing guidance, shown only when the device lacks the Malay voice. */
export function missingMalayVoiceMessage(): string {
  return "Bahasa Melayu voice is not installed on this device. Ask a grown-up to add a Malay voice in Settings → Text-to-speech. Words will play in English for now.";
}

/** Shown when the device cannot speak at all and the pack has no recording. */
export function speechUnavailableMessage(): string {
  return "This device cannot speak right now. Ask a grown-up to check the sound settings.";
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/**
 * Safari/iPadOS fills the voice list lazily: the first `getVoices()` call is
 * often empty until the engine finishes loading. Ask for voices on mount so a
 * child's first tap is not answered with silence.
 */
export function prepareSpeech(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.getVoices();
}

/**
 * Wait briefly for the system voice list (iPadOS populates it after page
 * load). Resolves with whatever is installed once `voiceschanged` fires or
 * the timeout passes — never rejects.
 */
export function waitForVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const immediate = synth.getVoices();
  if (immediate.length > 0) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener("voiceschanged", finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener("voiceschanged", finish);
    window.setTimeout(finish, timeoutMs);
  });
}

/** Voice availability of the current device (empty list = none installed). */
export function getSpeechAvailability(): SpeechAvailability {
  if (!isSpeechSupported()) return { supported: false, english: false, malay: false };
  const voices = window.speechSynthesis.getVoices() as SpeechSynthesisVoice[];
  return { supported: true, ...voiceAvailability(voices) };
}

let speechToken = 0;
let recording: HTMLAudioElement | null = null;

/**
 * Speak a plan step by step, slow and repeatable. Calling again cancels the
 * previous utterance so prompts never overlap.
 */
export function speakPlan(steps: SpeechStep[]): void {
  if (steps.length === 0 || !isSpeechSupported()) return;
  const synth = window.speechSynthesis;
  const token = ++speechToken;
  synth.cancel();
  const voices = synth.getVoices();

  let index = 0;
  const speakNext = () => {
    if (token !== speechToken || index >= steps.length) return;
    const step = steps[index++];
    const utterance = new SpeechSynthesisUtterance(step.text);
    utterance.lang = step.lang;
    utterance.rate = step.rate;
    utterance.pitch = 1.05;
    const voice = pickVoice(voices, step.lang);
    if (voice) utterance.voice = voice;
    utterance.onend = () => {
      if (token !== speechToken) return;
      window.setTimeout(speakNext, REPEAT_PAUSE_MS);
    };
    synth.speak(utterance);
  };

  window.setTimeout(speakNext, steps[0].pauseBeforeMs);
}

/** Stop any speech or prerecorded clip immediately. */
export function stopSpeech(): void {
  speechToken += 1;
  if (isSpeechSupported()) window.speechSynthesis.cancel();
  if (recording) {
    recording.pause();
    recording.currentTime = 0;
    recording = null;
  }
}

/**
 * Prerecorded fallback (PRD §2): fixed content ships a clip so a device with
 * no Malay voice can still play the word offline.
 */
export function playPrerecorded(url: string): void {
  stopSpeech();
  if (typeof Audio === "undefined") return;
  recording = new Audio(url);
  void recording.play().catch(() => {
    recording = null;
  });
}
