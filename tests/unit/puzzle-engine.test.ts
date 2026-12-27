import { beforeAll, describe, expect, it } from "vitest";
import { puzzle } from "../../src/engines/puzzle";
import { hasEngine, registerEngine } from "../../src/engines/registry";
import { startEngine } from "../../src/engines/dispatcher";
import {
  toEngineContent,
  type RawActivityItem,
  type StudentActivityContent,
} from "../../src/engines/content";
import type { EngineView } from "../../src/engines/types";

/**
 * T10.1 acceptance: the puzzle engine registers through the same mechanism as
 * the choice engines (no dispatcher/registry/scoring edits), cuts a picture
 * into difficulty-sized pieces, and keeps the shared no-penalty hint and star
 * rules.
 */

beforeAll(() => {
  if (!hasEngine(puzzle.type)) registerEngine(puzzle);
});

function prompt(id: string, groupId: string, order: number, imageUrl: string): RawActivityItem {
  return {
    id,
    kind: "PROMPT",
    groupId,
    order,
    promptEn: "Assemble the picture",
    promptMs: "Susun gambar",
    imageUrl,
    audioUrl: null,
    answerValue: null,
    isCorrect: false,
  };
}

function payload(difficulty: "EASY" | "NORMAL" = "EASY"): StudentActivityContent {
  return {
    assignmentId: "assignment-puzzle",
    activityId: "activity-puzzle",
    titleEn: "Puzzle Time",
    titleMs: "Masa Puzzle",
    engineType: "PUZZLE",
    revision: 1,
    difficulty,
    // No OPTION items: a puzzle question is one picture at both levels.
    items: [
      prompt("p-sea", "1", 0, "/gallery/puzzle-sea.jpg"),
      prompt("p-jungle", "2", 1, "/gallery/puzzle-jungle.jpg"),
    ],
  };
}

function board(view: EngineView) {
  if (!view.puzzle) throw new Error("expected a puzzle board");
  return view.puzzle;
}

describe("puzzle registration (T10.1)", () => {
  it("registers as PUZZLE next to the choice engines", () => {
    expect(hasEngine("PUZZLE")).toBe(true);
    expect(puzzle.type).toBe("PUZZLE");
  });

  it("plays prompt-only content without answer options", () => {
    const content = toEngineContent(payload());
    expect(content.questions).toHaveLength(2);
    expect(content.questions[0].options).toHaveLength(0);
  });
});

describe("puzzle board", () => {
  it("cuts the picture into 2x2 pieces for EASY", () => {
    const view = startEngine(toEngineContent(payload("EASY"))).view();
    const boardView = board(view);

    expect(view.kind).toBe("puzzle-board");
    expect(boardView.imageUrl).toBe("/gallery/puzzle-sea.jpg");
    expect(boardView.cols).toBe(2);
    expect(boardView.rows).toBe(2);
    expect(boardView.slots).toHaveLength(4);
    expect(boardView.pieces).toHaveLength(4);
    expect(view.progress).toEqual({ index: 1, total: 8 });
  });

  it("cuts the picture into six pieces for NORMAL", () => {
    const boardView = board(startEngine(toEngineContent(payload("NORMAL"))).view());
    expect(boardView.cols).toBe(3);
    expect(boardView.rows).toBe(2);
    expect(boardView.pieces).toHaveLength(6);
  });

  it("offers every piece exactly once and not in home order", () => {
    const boardView = board(startEngine(toEngineContent(payload())).view());
    const homes = boardView.pieces.map((piece) => piece.homeSlot).sort((a, b) => a - b);
    expect(homes).toEqual([0, 1, 2, 3]);
    expect(boardView.pieces.map((piece) => piece.homeSlot)).not.toEqual([0, 1, 2, 3]);
    expect(boardView.slots.every((slot) => slot.pieceId === null)).toBe(true);
  });
});

describe("puzzle play", () => {
  it("places a correct piece and advances progress", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    const first = board(runner.view()).pieces[0];

    const turn = runner.answer({ optionId: first.id, slotIndex: first.homeSlot });
    runner = turn.runner;

    expect(turn.feedback.outcome).toBe("correct");
    const after = board(runner.view());
    expect(after.slots[first.homeSlot].pieceId).toBe(first.id);
    expect(after.pieces).toHaveLength(3);
    expect(runner.view().progress.index).toBe(2);
  });

  it("reveals the slot after two misses and keeps it visible", () => {
    const content = toEngineContent(payload());
    const runner = startEngine(content);
    const piece = board(runner.view()).pieces[0];
    const wrongSlot = (piece.homeSlot + 1) % 4;

    const first = runner.answer({ optionId: piece.id, slotIndex: wrongSlot });
    expect(first.feedback.outcome).toBe("incorrect");
    expect(first.feedback.hintLevel).toBe(1);
    expect(board(first.runner.view()).hintedSlot).toBeNull();

    const second = first.runner.answer({ optionId: piece.id, slotIndex: wrongSlot });
    expect(second.feedback.hintLevel).toBe(2);
    expect(board(second.runner.view()).hintedSlot).toBe(piece.homeSlot);
    expect(board(second.runner.view()).hintedPieceId).toBe(piece.id);

    const third = second.runner.answer({ optionId: piece.id, slotIndex: wrongSlot });
    expect(third.feedback.hintLevel).toBe(2);
    expect(board(third.runner.view()).hintedSlot).toBe(piece.homeSlot);
  });

  it("places a guided piece without counting it as independent", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    const piece = board(runner.view()).pieces[0];
    const wrongSlot = (piece.homeSlot + 1) % 4;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      runner = runner.answer({ optionId: piece.id, slotIndex: wrongSlot }).runner;
    }

    const placed = runner.answer({ optionId: piece.id, slotIndex: piece.homeSlot });
    expect(placed.feedback.outcome).toBe("correct");
    expect(placed.runner.summarize().correctCount).toBe(0);
  });

  it("tracks retries separately when switching pieces", () => {
    let runner = startEngine(toEngineContent(payload()));
    const [a, b, c] = board(runner.view()).pieces;
    runner = runner.answer({ optionId: a.id, slotIndex: c.homeSlot }).runner;
    runner = runner.answer({ optionId: b.id, slotIndex: c.homeSlot }).runner;
    expect(runner.view().hintLevel).toBe(1);
    runner = runner.answer({ optionId: b.id, slotIndex: b.homeSlot }).runner;
    expect(runner.summarize().correctCount).toBe(1);
    runner = runner.answer({ optionId: a.id, slotIndex: c.homeSlot }).runner;
    expect(runner.view().hintLevel).toBe(2);
    runner = runner.answer({ optionId: a.id, slotIndex: a.homeSlot }).runner;
    expect(runner.summarize().correctCount).toBe(1);
  });

  it("moves to the next picture and finishes after both are rebuilt", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);

    let finished = false;
    while (!finished) {
      const view = board(runner.view());
      if (view.pieces.length === 0) throw new Error("empty tray before finishing");
      const piece = view.pieces[0];
      const turn = runner.answer({ optionId: piece.id, slotIndex: piece.homeSlot });
      runner = turn.runner;
      finished = turn.finished;
    }

    expect(runner.view().progress.index).toBe(8);
    expect(runner.summarize()).toEqual({ correctCount: 8, totalItems: 8, stars: 3 });
  });

  it("ignores a drop onto an occupied slot", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    const [first, second] = board(runner.view()).pieces;

    runner = runner
      .answer({ optionId: first.id, slotIndex: first.homeSlot })
      .runner;
    const occupied = runner.answer({ optionId: second.id, slotIndex: first.homeSlot });

    expect(occupied.feedback.outcome).toBe("incorrect");
    expect(occupied.feedback.hintLevel).toBe(0);
    expect(board(occupied.runner.view()).pieces).toHaveLength(3);
  });
});
