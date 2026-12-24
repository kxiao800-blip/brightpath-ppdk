import { beforeAll, describe, expect, it } from "vitest";
import { countFromPrompt, counting } from "../../src/engines/counting";
import { hasEngine, registerEngine } from "../../src/engines/registry";
import { startEngine } from "../../src/engines/dispatcher";
import {
  toEngineContent,
  type RawActivityItem,
  type StudentActivityContent,
} from "../../src/engines/content";
import type { EngineContent } from "../../src/engines/types";

/**
 * T6.3 acceptance: Counting shows a number of objects, offers numeric answers,
 * registers through the same mechanism, and keeps the shared no-penalty hint
 * and star rules.
 */

beforeAll(() => {
  if (!hasEngine(counting.type)) registerEngine(counting);
});

function prompt(id: string, groupId: string, order: number, count: number): RawActivityItem {
  return {
    id,
    kind: "PROMPT",
    groupId,
    order,
    promptEn: "How many apples?",
    promptMs: "Berapa banyak epal?",
    imageUrl: "/gallery/apple.jpg",
    audioUrl: null,
    answerValue: String(count),
    isCorrect: false,
  };
}

function numberOption(
  id: string,
  groupId: string,
  order: number,
  value: number,
  isCorrect = false,
): RawActivityItem {
  return {
    id,
    kind: "OPTION",
    groupId,
    order,
    promptEn: null,
    promptMs: null,
    imageUrl: null,
    audioUrl: null,
    answerValue: String(value),
    isCorrect,
  };
}

function payload(difficulty: "EASY" | "NORMAL" = "NORMAL"): StudentActivityContent {
  return {
    assignmentId: "assignment-count",
    activityId: "activity-count",
    titleEn: "Count with Me",
    titleMs: "Mari Mengira",
    engineType: "COUNTING",
    revision: 1,
    difficulty,
    items: [
      prompt("p-3", "1", 0, 3),
      numberOption("o-2", "1", 1, 2),
      numberOption("o-3", "1", 2, 3, true),
      numberOption("o-5", "1", 3, 5),
      prompt("p-5", "2", 4, 5),
      numberOption("o-3b", "2", 5, 3),
      numberOption("o-4", "2", 6, 4),
      numberOption("o-5b", "2", 7, 5, true),
    ],
  };
}

function correctId(content: EngineContent, questionIndex = 0): string {
  const found = content.questions[questionIndex].options.find((item) => item.isCorrect);
  if (!found) throw new Error("no correct option");
  return found.id;
}

describe("countFromPrompt", () => {
  it("reads the stored count and keeps it in a drawable range", () => {
    expect(countFromPrompt("3")).toBe(3);
    expect(countFromPrompt("0")).toBe(1);
    expect(countFromPrompt("99")).toBe(10);
    expect(countFromPrompt(null)).toBe(3);
    expect(countFromPrompt("many")).toBe(3);
  });
});

describe("counting view (T6.3)", () => {
  it("shows repeated objects and numeric answers", () => {
    const content = toEngineContent(payload());
    const view = startEngine(content).view();

    expect(view.promptMode).toBe("count");
    expect(view.promptCount).toBe(3);
    expect(view.promptImageUrl).toBe("/gallery/apple.jpg");
    expect([...view.options.map((option) => option.label ?? "")].sort()).toEqual([
      "2",
      "3",
      "5",
    ]);
    expect(view.options.map((option) => option.ariaLabel)).toContain("three");
    expect(view.options.every((option) => option.imageUrl === null)).toBe(true);
  });

  it("shows fewer choices on EASY but always includes the answer", () => {
    const easy = toEngineContent(payload("EASY"));
    expect(easy.questions[0].options).toHaveLength(2);
    expect(easy.questions[0].options.some((item) => item.isCorrect)).toBe(true);
  });

  it("advances only on the right number and scores the run", () => {
    const content = toEngineContent(payload());
    const runner = startEngine(content);

    const wrong = content.questions[0].options.find((item) => !item.isCorrect)!;
    const missed = runner.answer({ optionId: wrong.id });
    expect(missed.feedback.outcome).toBe("incorrect");
    expect(missed.feedback.hintLevel).toBe(1);

    const first = missed.runner.answer({ optionId: correctId(content, 0) });
    expect(first.runner.view().progress.index).toBe(2);
    expect(first.runner.view().promptCount).toBe(5);

    const second = first.runner.answer({ optionId: correctId(content, 1) });
    expect(second.finished).toBe(true);
    // One answer came after a hint (still independent), so 2/2 = 3 stars.
    expect(second.runner.summarize()).toEqual({ correctCount: 2, totalItems: 2, stars: 3 });
  });
});
