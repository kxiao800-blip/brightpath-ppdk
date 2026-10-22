import { createChoiceEngine } from "./choice-base";

/**
 * Engine ③ Counting (PRD F4): the child counts the objects shown and taps the
 * matching number. The prompt's answerValue stores how many objects to draw;
 * option answerValue stores the numeric answer.
 */

const NUMBER_WORDS: Record<string, string> = {
  "0": "zero",
  "1": "one",
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  "10": "ten",
};

/** How many pictures to draw: prompt.answerValue, clamped to a safe range. */
export function countFromPrompt(raw: string | null): number {
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(parsed)) return 3;
  return Math.min(Math.max(parsed, 1), 10);
}

export const counting = createChoiceEngine({
  type: "COUNTING",
  label: "Counting",
  columns: (question) => (question.options.length <= 2 ? 2 : 3),
  prompt: (question) => ({
    mode: "count",
    imageUrl: question.prompt.imageUrl,
    audioUrl: question.prompt.audioUrl,
    textEn: question.prompt.promptEn,
    textMs: question.prompt.promptMs,
    count: countFromPrompt(question.prompt.answerValue),
  }),
  option: (option) => {
    const value = option.answerValue ?? option.promptEn ?? "";
    return {
      label: value,
      ariaLabel: NUMBER_WORDS[value] ?? (value || "number"),
    };
  },
});
