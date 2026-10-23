import { starsFor } from "./scoring";
import type {
  EngineAnswer,
  EngineContent,
  EngineDefinition,
  EngineDifficulty,
  EngineEvaluation,
  EngineFeedback,
  EngineHintLevel,
  EnginePuzzleSlotView,
  EngineQuestion,
  EngineResult,
  EngineSession,
  EngineView,
} from "./types";

/**
 * Engine ④ Puzzle (PRD F4, P1): one picture is cut into a small grid. The
 * child drags (or taps) pieces from the tray into the matching slot.
 *
 * Difficulty controls the grid, not the number of questions:
 *   EASY   -> 2 x 2 (4 pieces)
 *   NORMAL -> 3 x 2 (6 pieces)
 *
 * Hint escalation follows the same no-penalty rules as the choice engines:
 *   wrong #1 -> level 1 (highlight the picture)
 *   wrong #2 -> level 2 (the correct slot and piece blink)
 *   wrong #3 -> level 3 (guided: the piece still counts as placed, but not
 *               as an independent piece, so it costs stars rather than blocks)
 * Stars: 1 participation, 2 at >=50% independent pieces, 3 at >=80%.
 *
 * This engine was added without touching dispatcher.ts, registry.ts or
 * scoring.ts — it only registers itself (Modularity P0 / T10.1).
 */

interface PuzzleState {
  content: EngineContent;
  index: number;
  cols: number;
  rows: number;
  placed: (string | null)[];
  tray: string[];
  attempt: number;
  hintLevel: EngineHintLevel;
  hintPieceId: string | null;
  /** Pieces demonstrated at level 3; they are placed but earn no credit. */
  guided: string[];
  correctCount: number;
  solvedPieces: number;
}

const GRID: Record<EngineDifficulty, { cols: number; rows: number }> = {
  EASY: { cols: 2, rows: 2 },
  NORMAL: { cols: 3, rows: 2 },
};

function gridFor(difficulty: EngineDifficulty): { cols: number; rows: number } {
  return GRID[difficulty] ?? GRID.NORMAL;
}

/** Piece ids are stable per group, so a replay rebuilds the same pieces. */
function pieceId(groupId: string, slot: number): string {
  return `${groupId}:${slot}`;
}

function slotOf(piece: string): number {
  const raw = piece.slice(piece.lastIndexOf(":") + 1);
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : -1;
}

/**
 * Deterministic shuffle (FNV-1a seed + LCG): pieces must not sit in their home
 * order, and replays/tests must produce the same tray.
 */
function shuffleSlots(count: number, seed: string): number[] {
  const slots = Array.from({ length: count }, (_, index) => index);
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  for (let index = slots.length - 1; index > 0; index -= 1) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const swap = hash % (index + 1);
    const value = slots[index];
    slots[index] = slots[swap];
    slots[swap] = value;
  }
  // Never hand the child a tray that already sits in home order.
  if (slots.every((slot, index) => slot === index) && slots.length > 1) {
    slots.push(slots.shift() as number);
  }
  return slots;
}

function boardFor(state: PuzzleState, question: EngineQuestion | undefined): void {
  const size = state.cols * state.rows;
  state.placed = Array.from({ length: size }, () => null);
  state.tray = question
    ? shuffleSlots(size, question.groupId).map((slot) => pieceId(question.groupId, slot))
    : [];
  state.attempt = 0;
  state.hintLevel = 0;
  state.hintPieceId = null;
}

function initialState(content: EngineContent): PuzzleState {
  const grid = gridFor(content.difficulty);
  const state: PuzzleState = {
    content,
    index: 0,
    cols: grid.cols,
    rows: grid.rows,
    placed: [],
    tray: [],
    attempt: 0,
    hintLevel: 0,
    hintPieceId: null,
    guided: [],
    correctCount: 0,
    solvedPieces: 0,
  };
  boardFor(state, content.questions[0]);
  return state;
}

const EMPTY_FEEDBACK: EngineFeedback = {
  outcome: "incorrect",
  hintLevel: 0,
  hintedOptionId: null,
  correctOptionId: null,
};

function totalPieces(state: PuzzleState): number {
  return state.content.questions.length * state.cols * state.rows;
}

export const puzzle: EngineDefinition = {
  type: "PUZZLE",
  label: "Puzzle",

  createSession(content: EngineContent): EngineSession {
    return initialState(content);
  },

  view(session: EngineSession): EngineView {
    const state = session as PuzzleState;
    const question = state.content.questions[state.index];
    const total = totalPieces(state);
    const slots: EnginePuzzleSlotView[] = state.placed.map((piece, index) => ({
      index,
      pieceId: piece,
    }));
    return {
      kind: "puzzle-board",
      columns: state.cols === 2 ? 2 : 3,
      promptMode: "image",
      promptImageUrl: question?.prompt.imageUrl ?? null,
      promptAudioUrl: question?.prompt.audioUrl ?? null,
      promptEn: question?.prompt.promptEn ?? null,
      promptMs: question?.prompt.promptMs ?? null,
      progress: {
        index: total === 0 ? 0 : Math.min(state.solvedPieces + 1, total),
        total,
      },
      hintLevel: state.hintLevel,
      hintedOptionId: null,
      options: [],
      puzzle: {
        imageUrl: question?.prompt.imageUrl ?? "",
        rows: state.rows,
        cols: state.cols,
        slots,
        pieces: state.tray.map((piece) => {
          const home = slotOf(piece);
          return { id: piece, homeSlot: home, ariaLabel: `Piece ${home + 1}` };
        }),
        hintedSlot:
          state.hintLevel >= 2 && state.hintPieceId ? slotOf(state.hintPieceId) : null,
        hintedPieceId: state.hintLevel >= 2 ? state.hintPieceId : null,
      },
    };
  },

  evaluate(session: EngineSession, answer: EngineAnswer): EngineEvaluation {
    const state: PuzzleState = {
      ...(session as PuzzleState),
      placed: [...(session as PuzzleState).placed],
      tray: [...(session as PuzzleState).tray],
      guided: [...(session as PuzzleState).guided],
    };
    const question = state.content.questions[state.index];
    const size = state.cols * state.rows;
    const slotIndex = answer.slotIndex;

    if (!question) {
      return { session: state, feedback: EMPTY_FEEDBACK, finished: true };
    }

    const piece = state.tray.find((candidate) => candidate === answer.optionId);
    const slotValid =
      typeof slotIndex === "number" &&
      Number.isInteger(slotIndex) &&
      slotIndex >= 0 &&
      slotIndex < size;
    if (!piece || !slotValid || state.placed[slotIndex] !== null) {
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

    if (slotOf(piece) === slotIndex) {
      state.placed[slotIndex] = piece;
      state.tray = state.tray.filter((candidate) => candidate !== piece);
      state.solvedPieces += 1;
      if (!state.guided.includes(piece)) state.correctCount += 1;

      state.attempt = 0;
      state.hintLevel = 0;
      state.hintPieceId = null;

      if (state.tray.length === 0) {
        state.index += 1;
        boardFor(state, state.content.questions[state.index]);
      }

      return {
        session: state,
        feedback: {
          outcome: "correct",
          hintLevel: 0,
          hintedOptionId: null,
          correctOptionId: piece,
        },
        finished: state.index >= state.content.questions.length,
      };
    }

    state.attempt += 1;
    const level = Math.min(state.attempt, 3) as EngineHintLevel;
    state.hintLevel = Math.max(state.hintLevel, level) as EngineHintLevel;
    state.hintPieceId = piece;
    if (state.hintLevel === 3 && !state.guided.includes(piece)) {
      // Guided placement: the piece may still be dropped, but it will not
      // count as independent from here on.
      state.guided.push(piece);
      state.attempt = 0;
    }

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
  },

  summarize(session: EngineSession): EngineResult {
    const state = session as PuzzleState;
    const total = totalPieces(state);
    return {
      correctCount: state.correctCount,
      totalItems: total,
      stars: starsFor(state.correctCount, total),
    };
  },
};
