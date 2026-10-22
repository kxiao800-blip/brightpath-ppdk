import { createChoiceEngine } from "./choice-base";

/**
 * Engine ① Pairing (PRD F4): the child sees a target picture and taps the
 * matching picture among the options. No reading required.
 *
 * Behaviour (hints, guided answers, stars) is supplied by the shared
 * tap-to-answer base so every choice engine treats children identically.
 */
export const pairing = createChoiceEngine({
  type: "PAIRING",
  label: "Pairing",
  columns: (question) => (question.options.length <= 2 ? 2 : 3),
  prompt: (question) => ({
    mode: "image",
    imageUrl: question.prompt.imageUrl,
    audioUrl: question.prompt.audioUrl,
    textEn: question.prompt.promptEn,
    textMs: question.prompt.promptMs,
    count: null,
  }),
});
