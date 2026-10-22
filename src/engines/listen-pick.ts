import { createChoiceEngine } from "./choice-base";

/**
 * Engine ② ListenPick (PRD F4): the child hears a word (TTS, or a prerecorded
 * clip when the device lacks the Malay voice) and taps the matching picture.
 * The prompt carries no target picture, only the spoken word.
 *
 * Registered through the registry like every other engine — the dispatcher,
 * scheduler and player contain no reference to this type.
 */
export const listenPick = createChoiceEngine({
  type: "LISTEN_PICK",
  label: "Listen and pick",
  columns: (question) => (question.options.length <= 2 ? 2 : 3),
  prompt: (question) => ({
    mode: "listen",
    imageUrl: null,
    audioUrl: question.prompt.audioUrl,
    textEn: question.prompt.promptEn,
    textMs: question.prompt.promptMs,
    count: null,
  }),
});
