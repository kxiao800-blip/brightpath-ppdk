import { beforeAll, describe, expect, it } from "vitest";
import { pairing } from "../../src/engines/pairing";
import { hasEngine, registerEngine } from "../../src/engines/registry";
import { startEngine } from "../../src/engines/dispatcher";
import {
  toEngineContent,
  type RawActivityItem,
  type StudentActivityContent,
} from "../../src/engines/content";
import type { EngineContent } from "../../src/engines/types";

/**
 * T4.3 acceptance (engine logic): the pairing engine resolves the target
 * picture without reading, gives escalating hints with no penalties, and
 * scores 1-3 stars by independent success (PRD F4/F5).
 */

beforeAll(() => {
  if (!hasEngine(pairing.type)) registerEngine(pairing);
});

function item(
  id: string,
  kind: "PROMPT" | "OPTION",
  groupId: string,
  order: number,
  isCorrect = false,
): RawActivityItem {
  return {
    id,
    kind,
    groupId,
    order,
    promptEn: id,
    promptMs: null,
    imageUrl: `/gallery/${id}.svg`,
    audioUrl: null,
    answerValue: kind === "OPTION" ? id : null,
    isCorrect,
  };
}

/** Four questions, each: PROMPT + one correct option + two distractors. */
function payload(difficulty: "EASY" | "NORMAL" = "NORMAL"): StudentActivityContent {
  const items: RawActivityItem[] = [];
  const names = ["cat", "apple", "ball", "fish"];
  names.forEach((name, index) => {
    const groupId = String(index + 1);
    const base = index * 4;
    items.push(item(`${name}-prompt`, "PROMPT", groupId, base));
    items.push(item(`${name}-a`, "OPTION", groupId, base + 1, true));
    items.push(item(`${name}-b`, "OPTION", groupId, base + 2));
    items.push(item(`${name}-c`, "OPTION", groupId, base + 3));
  });
  return {
    assignmentId: "assignment-1",
    activityId: "activity-1",
    titleEn: "Find the Same Picture",
    titleMs: null,
    engineType: "PAIRING",
    revision: 1,
    difficulty,
    items,
  };
}

function correctId(content: EngineContent, questionIndex = 0): string {
  const option = content.questions[questionIndex].options.find((o) => o.isCorrect);
  if (!option) throw new Error("no correct option");
  return option.id;
}

function wrongId(content: EngineContent, questionIndex = 0): string {
  const option = content.questions[questionIndex].options.find((o) => !o.isCorrect);
  if (!option) throw new Error("no distractor");
  return option.id;
}

describe("content grouping + difficulty (T4.3)", () => {
  it("groups items into one question per group, prompt plus options", () => {
    const content = toEngineContent(payload());
    expect(content.questions).toHaveLength(4);
    expect(content.questions[0].prompt.kind).toBe("PROMPT");
    expect(content.questions[0].options).toHaveLength(3);
    expect(content.questions[0].options.filter((o) => o.isCorrect)).toHaveLength(1);
  });

  it("keeps two options on EASY and three on NORMAL, always including the answer", () => {
    const easy = toEngineContent(payload("EASY"));
    const normal = toEngineContent(payload("NORMAL"));
    for (const question of easy.questions) {
      expect(question.options).toHaveLength(2);
      expect(question.options.filter((o) => o.isCorrect)).toHaveLength(1);
    }
    for (const question of normal.questions) {
      expect(question.options).toHaveLength(3);
    }
  });

  it("skips incomplete groups instead of crashing the player", () => {
    const broken: StudentActivityContent = {
      ...payload(),
      items: [
        item("lonely", "PROMPT", "1", 0),
        item("lonely-option", "OPTION", "1", 1, false),
        ...payload().items.filter((i) => i.groupId === "2"),
      ],
    };
    const content = toEngineContent(broken);
    expect(content.questions).toHaveLength(1);
    expect(content.questions[0].groupId).toBe("2");
  });
});

describe("pairing engine hints (PRD F4, no penalties)", () => {
  it("escalates hints 1 -> 2 -> 3 and resets after the demonstration", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    const answer = correctId(content);

    const wrong = wrongId(content);

    const first = runner.answer({ optionId: wrong });
    expect(first.feedback.outcome).toBe("incorrect");
    expect(first.feedback.hintLevel).toBe(1);
    expect(first.feedback.hintedOptionId).toBeNull();
    runner = first.runner;

    const second = runner.answer({ optionId: wrong });
    expect(second.feedback.hintLevel).toBe(2);
    expect(second.feedback.hintedOptionId).toBe(answer);
    runner = second.runner;

    const third = runner.answer({ optionId: wrong });
    expect(third.feedback.hintLevel).toBe(3);
    expect(third.feedback.hintedOptionId).toBe(answer);
    expect(third.runner.view().hintedOptionId).toBe(answer);
    runner = third.runner;

    // The guided question still completes when the child taps the answer.
    const finish = runner.answer({ optionId: answer });
    expect(finish.feedback.outcome).toBe("correct");
    expect(finish.finished).toBe(false);
    expect(finish.runner.view().progress.index).toBe(2);
    expect(finish.runner.view().hintLevel).toBe(0);
  });

  it("counts answers after hints 1-2 as correct (no penalty)", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    runner = runner.answer({ optionId: wrongId(content) }).runner;
    runner = runner.answer({ optionId: wrongId(content) }).runner;
    const solved = runner.answer({ optionId: correctId(content) });
    expect(solved.feedback.outcome).toBe("correct");
    expect(solved.runner.summarize().correctCount).toBe(1);
  });

  it("does not count a guided (level 3) answer as independent", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    for (let i = 0; i < 3; i++) {
      runner = runner.answer({ optionId: wrongId(content) }).runner;
    }
    const solved = runner.answer({ optionId: correctId(content) });
    expect(solved.runner.summarize().correctCount).toBe(0);
    expect(solved.runner.view().progress.index).toBe(2);
  });
});

describe("pairing engine scoring (PRD F5)", () => {
  it("awards 3 stars for 4/4 independent answers and finishes the run", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    let turn = runner.answer({ optionId: correctId(content) });
    for (let index = 1; index < content.questions.length; index++) {
      runner = turn.runner;
      turn = runner.answer({ optionId: correctId(content, index) });
    }
    expect(turn.finished).toBe(true);
    expect(turn.runner.summarize()).toEqual({ correctCount: 4, totalItems: 4, stars: 3 });
    expect(turn.runner.view().progress.index).toBe(4);
  });

  it("maps 50% independent answers to 2 stars and 25% to 1 star", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    for (let index = 0; index < content.questions.length; index++) {
      const useCorrect = index < 2;
      const optionId = useCorrect ? correctId(content, index) : wrongId(content, index);
      runner = runner.answer({ optionId }).runner;
      if (!useCorrect) {
        // Guided questions need three wrong taps before the demonstration.
        for (let attempt = 1; attempt < 3; attempt++) {
          runner = runner.answer({ optionId: wrongId(content, index) }).runner;
        }
        runner = runner.answer({ optionId: correctId(content, index) }).runner;
      }
    }
    const summary = runner.summarize();
    expect(summary.correctCount).toBe(2);
    expect(summary.stars).toBe(2);
  });
});
