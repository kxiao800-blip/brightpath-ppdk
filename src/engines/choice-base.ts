import { starsFor } from "./scoring";
import type {
  EngineAnswer,
  EngineContent,
  EngineContentItem,
  EngineDefinition,
  EngineEvaluation,
  EngineHintLevel,
  EngineOptionView,
  EngineQuestion,
  EngineResult,
  EngineSession,
  EngineSwatch,
  EngineView,
} from "./types";

/**
 * Shared tap-to-answer behaviour for picture-choice engines (T6.2/T6.3).
 *
 * After one miss the child can still earn credit. The second miss reveals
 * the answer. Tapping it advances without adding an independent answer.
 *
 * Engines differ only in how the prompt and options look, which each engine
 * supplies through `prompt()` / `option()`. The scheduler, registry and player
 * stay engine-agnostic.
 */

export interface ChoicePrompt {
  mode: "image" | "listen" | "count" | "swatch";
  imageUrl: string | null;
  audioUrl: string | null;
  textEn: string | null;
  textMs: string | null;
  count: number | null;
  swatch?: EngineSwatch | null;
}

export interface ChoiceEngineSpec {
  /** Registry key; matches Activity.engineType (PRD §9.1). */
  readonly type: string;
  /** Human-readable name for teacher-side pickers. */
  readonly label: string;
  prompt(question: EngineQuestion): ChoicePrompt;
  /** Optional label overrides (e.g. number words for counting). */
  option?(option: EngineContentItem): Pick<EngineOptionView, "label" | "ariaLabel" | "swatch">;
  columns?(question: EngineQuestion): 2 | 3;
}

interface ChoiceState {
  content: EngineContent;
  index: number;
  hintLevel: EngineHintLevel;
  hintTargetId: string | null;
  correctCount: number;
}

function initialState(content: EngineContent): ChoiceState {
  return {
    content,
    index: 0,
    hintLevel: 0,
    hintTargetId: null,
    correctCount: 0,
  };
}

function currentQuestion(state: ChoiceState) {
  return state.content.questions[state.index];
}

function defaultOption(option: EngineContentItem): EngineOptionView {
  return {
    id: option.id,
    imageUrl: option.imageUrl,
    label: option.answerValue ?? option.promptEn,
    ariaLabel: option.promptEn ?? option.answerValue ?? "option",
    speechText: option.promptEn ?? option.answerValue ?? null,
  };
}

export function createChoiceEngine(spec: ChoiceEngineSpec): EngineDefinition {
  return {
    type: spec.type,
    label: spec.label,

    createSession(content: EngineContent): EngineSession {
      return initialState(content);
    },

    view(session: EngineSession): EngineView {
      const state = session as ChoiceState;
      const total = state.content.questions.length;
      const question = currentQuestion(state);
      const prompt: ChoicePrompt = question
        ? spec.prompt(question)
        : {
            mode: "image",
            imageUrl: null,
            audioUrl: null,
            textEn: null,
            textMs: null,
            count: null,
          };
      return {
        kind: "choice-grid",
        columns: question
          ? spec.columns
            ? spec.columns(question)
            : question.options.length <= 2
              ? 2
              : 3
          : 2,
        promptMode: prompt.mode,
        promptImageUrl: prompt.imageUrl,
        promptAudioUrl: prompt.audioUrl,
        promptEn: prompt.textEn,
        promptMs: prompt.textMs,
        promptCount: prompt.count,
        promptSwatch: prompt.swatch ?? null,
        progress: {
          index: total === 0 ? 0 : Math.min(state.index + 1, total),
          total,
        },
        hintLevel: state.hintLevel,
        hintedOptionId: state.hintTargetId,
        options: (question?.options ?? []).map((option) => {
          const base = defaultOption(option);
          return spec.option ? { ...base, ...spec.option(option) } : base;
        }),
      };
    },

    evaluate(session: EngineSession, answer: EngineAnswer): EngineEvaluation {
      const state = { ...(session as ChoiceState) };
      const question = currentQuestion(state);
      const total = state.content.questions.length;

      if (!question) {
        return {
          session: state,
          feedback: {
            outcome: "incorrect",
            hintLevel: state.hintLevel,
            hintedOptionId: null,
            correctOptionId: null,
          },
          finished: state.index >= total,
        };
      }

      const chosen = question.options.find((option) => option.id === answer.optionId);
      const correctOption = question.options.find((option) => option.isCorrect) ?? null;

      if (!chosen || !correctOption) {
        return {
          session: state,
          feedback: {
            outcome: "incorrect",
            hintLevel: state.hintLevel,
            hintedOptionId: null,
            correctOptionId: null,
          },
          finished: false,
        };
      }

      if (chosen.isCorrect) {
        if (state.hintLevel < 2) state.correctCount += 1;
        state.index += 1;
        state.hintLevel = 0;
        state.hintTargetId = null;
        return {
          session: state,
          feedback: {
            outcome: "correct",
            hintLevel: 0,
            hintedOptionId: null,
            correctOptionId: correctOption.id,
          },
          finished: state.index >= total,
        };
      }

      state.hintLevel = state.hintLevel === 0 ? 1 : 2;
      if (state.hintLevel === 2) state.hintTargetId = correctOption.id;
      return {
        session: state,
        feedback: {
          outcome: "incorrect",
          hintLevel: state.hintLevel,
          hintedOptionId: state.hintTargetId,
          correctOptionId: null,
        },
        finished: false,
      };
    },

    summarize(session: EngineSession): EngineResult {
      const state = session as ChoiceState;
      const total = state.content.questions.length;
      return {
        correctCount: state.correctCount,
        totalItems: total,
        stars: starsFor(state.correctCount, total),
      };
    },
  };
}
