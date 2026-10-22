import { starsFor } from "./scoring";
import type {
  EngineAnswer,
  EngineContent,
  EngineDefinition,
  EngineEvaluation,
  EngineHintLevel,
  EngineResult,
  EngineSession,
  EngineView,
} from "./types";

/**
 * Engine ① Pairing (PRD F4): the child sees a target picture and taps the
 * matching picture among the options. No reading required.
 *
 * Hint escalation is built in (PRD F4, no penalties):
 *   wrong #1 -> level 1 (highlight prompt area)
 *   wrong #2 -> level 2 (correct option blinks)
 *   wrong #3 -> level 3 (auto-demonstration: option revealed, attempts reset)
 * A question answered independently (before level 3) counts as correct; a
 * guided one still advances so the child is never blocked, and it simply
 * earns fewer stars — no punishment is shown.
 */

interface PairingState {
  content: EngineContent;
  index: number;
  attempt: number;
  hintLevel: EngineHintLevel;
  hintTargetId: string | null;
  guided: boolean;
  correctCount: number;
  resolved: boolean;
}

function initialState(content: EngineContent): PairingState {
  return {
    content,
    index: 0,
    attempt: 0,
    hintLevel: 0,
    hintTargetId: null,
    guided: false,
    correctCount: 0,
    resolved: false,
  };
}

function currentQuestion(state: PairingState) {
  return state.content.questions[state.index];
}

const pairingEngine: EngineDefinition = {
  type: "PAIRING",
  label: "Pairing",

  createSession(content: EngineContent): EngineSession {
    return initialState(content);
  },

  view(session: EngineSession): EngineView {
    const state = session as PairingState;
    const total = state.content.questions.length;
    const question = currentQuestion(state);
    return {
      kind: "choice-grid",
      columns: question && question.options.length <= 2 ? 2 : 3,
      promptImageUrl: question?.prompt.imageUrl ?? null,
      promptAudioUrl: question?.prompt.audioUrl ?? null,
      promptEn: question?.prompt.promptEn ?? null,
      progress: {
        index: total === 0 ? 0 : Math.min(state.index + 1, total),
        total,
      },
      hintLevel: state.hintLevel,
      hintedOptionId: state.hintLevel >= 2 ? state.hintTargetId : null,
      options: (question?.options ?? []).map((option) => ({
        id: option.id,
        imageUrl: option.imageUrl,
        label: option.answerValue ?? option.promptEn,
        ariaLabel: option.promptEn ?? option.answerValue ?? "picture",
      })),
    };
  },

  evaluate(session: EngineSession, answer: EngineAnswer): EngineEvaluation {
    const state = { ...(session as PairingState) };
    const question = currentQuestion(state);
    const total = state.content.questions.length;

    if (!question || state.resolved) {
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
      if (!state.guided) state.correctCount += 1;
      state.index += 1;
      state.resolved = false;
      state.attempt = 0;
      state.hintLevel = 0;
      state.hintTargetId = null;
      state.guided = false;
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

    state.attempt += 1;
    const level = Math.min(state.attempt, 3) as EngineHintLevel;
    state.hintLevel = Math.max(state.hintLevel, level) as EngineHintLevel;
    if (state.hintLevel >= 2) state.hintTargetId = correctOption.id;
    if (state.hintLevel === 3 && !state.guided) {
      // Auto-demonstration reached: mark guided, then reset the counter so the
      // child can answer independently (the revealed option stays visible).
      state.guided = true;
      state.attempt = 0;
    }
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
    const state = session as PairingState;
    const total = state.content.questions.length;
    return {
      correctCount: state.correctCount,
      totalItems: total,
      stars: starsFor(state.correctCount, total),
    };
  },
};

export const pairing = pairingEngine;
