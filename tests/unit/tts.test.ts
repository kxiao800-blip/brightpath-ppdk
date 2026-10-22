import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildSpeechPlan,
  missingMalayVoiceMessage,
  normaliseLanguage,
  NORMAL_RATE,
  pickVoice,
  SLOW_RATE,
  speechUnavailableMessage,
  voiceAvailability,
  type VoiceLike,
} from "../../src/lib/tts";

/**
 * T6.1 acceptance (pure logic): language detection, voice availability,
 * never reading Malay with an English voice, slow/repeat plan building, and
 * the install guidance shown when the Malay voice pack is missing.
 */

const bothVoices: VoiceLike[] = [
  { lang: "en-US", name: "English (United States)" },
  { lang: "ms-MY", name: "Bahasa Melayu" },
];

const englishOnly: VoiceLike[] = [{ lang: "en-GB", name: "English (United Kingdom)" }];

describe("language detection", () => {
  it("maps Malay and English tags to the two teaching languages", () => {
    expect(normaliseLanguage("ms-MY")).toBe("ms-MY");
    expect(normaliseLanguage("ms")).toBe("ms-MY");
    expect(normaliseLanguage("en-US")).toBe("en");
    expect(normaliseLanguage("en")).toBe("en");
  });

  it("ignores unrelated or empty tags", () => {
    expect(normaliseLanguage("fr-FR")).toBeNull();
    expect(normaliseLanguage("")).toBeNull();
    expect(normaliseLanguage(null)).toBeNull();
  });

  it("detects which teaching voices are installed", () => {
    expect(voiceAvailability(bothVoices)).toEqual({ english: true, malay: true });
    expect(voiceAvailability(englishOnly)).toEqual({ english: true, malay: false });
    expect(voiceAvailability([])).toEqual({ english: false, malay: false });
  });

  it("prefers the exact regional voice and falls back to the same language", () => {
    const voices: VoiceLike[] = [
      { lang: "en-GB", name: "British" },
      { lang: "ms", name: "Generic Malay" },
      { lang: "ms-MY", name: "Malay (Malaysia)" },
    ];
    expect(pickVoice(voices, "ms-MY")?.name).toBe("Malay (Malaysia)");
    expect(pickVoice(englishOnly, "en")?.name).toBe("English (United Kingdom)");
    expect(pickVoice(englishOnly, "ms-MY")).toBeNull();
  });
});

describe("speech plan (slow, repeatable, language-safe)", () => {
  it("reads Malay then English when both voices exist", () => {
    const plan = buildSpeechPlan(
      { textEn: "cat", textMs: "kucing" },
      { english: true, malay: true },
    );
    expect(plan.needsMalayInstall).toBe(false);
    expect(plan.steps.map((step) => [step.text, step.lang])).toEqual([
      ["kucing", "ms-MY"],
      ["cat", "en"],
    ]);
    expect(plan.steps.every((step) => step.rate === SLOW_RATE)).toBe(true);
  });

  it("never reads Malay text with an English voice", () => {
    const plan = buildSpeechPlan(
      { textEn: "cat", textMs: "kucing" },
      { english: true, malay: false },
    );
    expect(plan.needsMalayInstall).toBe(true);
    expect(plan.steps.map((step) => step.text)).toEqual(["cat"]);
    expect(plan.steps.every((step) => step.lang === "en")).toBe(true);
  });

  it("returns no speech when only Malay text exists without a Malay voice", () => {
    const plan = buildSpeechPlan({ textMs: "kucing" }, { english: true, malay: false });
    expect(plan.needsMalayInstall).toBe(true);
    expect(plan.steps).toEqual([]);
  });

  it("repeats the full language sequence and keeps a quiet gap", () => {
    const plan = buildSpeechPlan(
      { textEn: "cat", textMs: "kucing" },
      { english: true, malay: true },
      { repeat: 2 },
    );
    expect(plan.steps).toHaveLength(4);
    expect(plan.steps.map((step) => step.lang)).toEqual(["ms-MY", "en", "ms-MY", "en"]);
    expect(plan.steps[0].pauseBeforeMs).toBe(0);
    expect(plan.steps.slice(1).every((step) => step.pauseBeforeMs > 0)).toBe(true);
  });

  it("clamps repeats to 1-3 and supports a normal speed", () => {
    const clamped = buildSpeechPlan({ textEn: "cat" }, { english: true, malay: false }, { repeat: 9 });
    expect(clamped.steps).toHaveLength(3);

    const fast = buildSpeechPlan({ textEn: "cat" }, { english: true, malay: false }, { slow: false });
    expect(fast.steps[0].rate).toBe(NORMAL_RATE);
  });

  it("says nothing when no teaching voice is available", () => {
    const plan = buildSpeechPlan(
      { textEn: "cat", textMs: "kucing" },
      { english: false, malay: false },
    );
    expect(plan.steps).toEqual([]);
    expect(plan.needsMalayInstall).toBe(true);
  });
});

describe("guidance copy", () => {
  it("tells a grown-up how to install the Malay voice", () => {
    expect(missingMalayVoiceMessage()).toMatch(/malay/i);
    expect(missingMalayVoiceMessage()).toMatch(/settings|install/i);
  });

  it("has a separate message when the device cannot speak at all", () => {
    expect(speechUnavailableMessage()).toMatch(/sound/i);
    expect(speechUnavailableMessage()).not.toBe(missingMalayVoiceMessage());
  });
});

describe("audio track separation (PRD §2 architecture)", () => {
  const tts = readFileSync(resolve(process.cwd(), "src/lib/tts.ts"), "utf8");
  const feedback = readFileSync(resolve(process.cwd(), "src/lib/feedback-audio.ts"), "utf8");

  it("shares no code between TTS and feedback sounds", () => {
    expect(tts).not.toMatch(/from\s+["'][^"']*feedback-audio["']/);
    expect(feedback).not.toMatch(/from\s+["'][^"']*\/tts["']/);
    expect(tts).not.toMatch(/AudioContext|webkitAudioContext|playCorrect|playWrong|playCheer/);
    expect(feedback).not.toMatch(/speechSynthesis|SpeechSynthesisUtterance/);
  });

  it("keeps feedback sounds on Web Audio and teaching speech on Web Speech", () => {
    expect(feedback).toMatch(/AudioContext/);
    expect(tts).toMatch(/speechSynthesis/);
  });
});
