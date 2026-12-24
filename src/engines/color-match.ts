import { createChoiceEngine } from "./choice-base";
import type { EngineSwatch } from "./types";

/**
 * Engine ⑤ Color Match (A1 Table 3, the modifiability demonstration): the
 * child sees one colour and taps the same colour below.
 *
 * Every swatch also has its own pattern and its name, so a child who cannot
 * tell two colours apart can still match them. The player draws a swatch for
 * any option that carries a `swatch`; it does not know about this engine.
 */

export const COLORS: Record<string, EngineSwatch> = {
  red: { name: "red", hex: "#d64545", pattern: "stripes" },
  orange: { name: "orange", hex: "#ee8a2e", pattern: "checks" },
  yellow: { name: "yellow", hex: "#f5cd3d", pattern: "dots" },
  green: { name: "green", hex: "#3f9e5e", pattern: "waves" },
  blue: { name: "blue", hex: "#3b7dd8", pattern: "rings" },
  purple: { name: "purple", hex: "#8457b8", pattern: "stars" },
  pink: { name: "pink", hex: "#ec86ae", pattern: "zigzag" },
  brown: { name: "brown", hex: "#8a5a3b", pattern: "plain" },
};

export function isColorName(value: string): boolean {
  return Object.hasOwn(COLORS, value);
}

function swatchFor(value: string | null): EngineSwatch | null {
  return value !== null && isColorName(value) ? COLORS[value] : null;
}

export const colorMatch = createChoiceEngine({
  type: "COLOR_MATCH",
  label: "Color Match",
  prompt: (question) => {
    const correct = question.options.find((option) => option.isCorrect);
    return {
      mode: "swatch",
      imageUrl: null,
      audioUrl: question.prompt.audioUrl,
      textEn: question.prompt.promptEn,
      textMs: question.prompt.promptMs,
      count: null,
      swatch: swatchFor(correct?.answerValue ?? null),
    };
  },
  option: (option) => {
    const name = option.answerValue ?? option.promptEn ?? "";
    return { label: name, ariaLabel: name || "colour", swatch: swatchFor(option.answerValue) };
  },
});
