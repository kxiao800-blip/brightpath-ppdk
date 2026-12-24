import { beforeAll, describe, expect, it } from "vitest";
import { listenPick } from "../../src/engines/listen-pick";
import { registerBuiltInEngines } from "../../src/engines";
import { hasEngine, registerEngine } from "../../src/engines/registry";
import { startEngine } from "../../src/engines/dispatcher";
import {
  toEngineContent,
  type RawActivityItem,
  type StudentActivityContent,
} from "../../src/engines/content";
import type { EngineContent } from "../../src/engines/types";

/**
 * T6.2 acceptance: ListenPick runs entirely through the registry/dispatcher,
 * asks the child to listen (no target picture), accepts a picture answer, and
 * uses the same no-penalty hint and star rules as every other engine.
 */

beforeAll(() => {
  if (!hasEngine(listenPick.type)) registerEngine(listenPick);
});

const prompt = (
  id: string,
  groupId: string,
  order: number,
  en: string,
  ms: string,
  audioUrl: string | null = null,
): RawActivityItem => ({
  id,
  kind: "PROMPT",
  groupId,
  order,
  promptEn: en,
  promptMs: ms,
  imageUrl: null,
  audioUrl,
  answerValue: null,
  isCorrect: false,
});

const option = (
  id: string,
  groupId: string,
  order: number,
  word: string,
  isCorrect = false,
): RawActivityItem => ({
  id,
  kind: "OPTION",
  groupId,
  order,
  promptEn: word,
  promptMs: null,
  imageUrl: `/gallery/${word}.svg`,
  audioUrl: null,
  answerValue: word,
  isCorrect,
});

function payload(difficulty: "EASY" | "NORMAL" = "NORMAL"): StudentActivityContent {
  return {
    assignmentId: "assignment-listen",
    activityId: "activity-listen",
    titleEn: "Listen and Find",
    titleMs: "Dengar dan Cari",
    engineType: "LISTEN_PICK",
    revision: 1,
    difficulty,
    items: [
      prompt("p-cat", "1", 0, "cat", "kucing"),
      option("cat", "1", 1, "cat", true),
      option("dog", "1", 2, "dog"),
      option("fish", "1", 3, "fish"),
      prompt("p-apple", "2", 4, "apple", "epal", "/audio/apple.mp3"),
      option("apple", "2", 5, "apple", true),
      option("ball", "2", 6, "ball"),
      option("sun", "2", 7, "sun"),
    ],
  };
}

function correctId(content: EngineContent, questionIndex = 0): string {
  const found = content.questions[questionIndex].options.find((item) => item.isCorrect);
  if (!found) throw new Error("no correct option");
  return found.id;
}

describe("listen-pick view (T6.2)", () => {
  it("registers through the composition root like any other engine", () => {
    registerBuiltInEngines();
    expect(hasEngine("LISTEN_PICK")).toBe(true);
  });

  it("asks the child to listen instead of showing a target picture", () => {
    const content = toEngineContent(payload());
    const view = startEngine(content).view();

    expect(view.promptMode).toBe("listen");
    expect(view.promptImageUrl).toBeNull();
    expect(view.promptEn).toBe("cat");
    expect(view.promptMs).toBe("kucing");
    expect(view.promptAudioUrl).toBeNull();
    expect(view.options).toHaveLength(3);
    expect(view.options[0].imageUrl).toMatch(/\.svg$/);
  });

  it("passes a prerecorded fallback clip through to the player", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    runner = runner.answer({ optionId: correctId(content) }).runner;
    expect(runner.view().promptAudioUrl).toBe("/audio/apple.mp3");
  });

  it("caps distractors on EASY and keeps the answer", () => {
    const easy = toEngineContent(payload("EASY"));
    for (const question of easy.questions) {
      expect(question.options).toHaveLength(2);
      expect(question.options.some((item) => item.isCorrect)).toBe(true);
    }
  });
});

describe("listen-pick play loop (T6.2)", () => {
  it("gives a gentle hint on the first wrong tap and never blocks the child", () => {
    const content = toEngineContent(payload());
    let runner = startEngine(content);
    const wrong = content.questions[0].options.find((item) => !item.isCorrect);
    expect(wrong).toBeTruthy();

    const turn = runner.answer({ optionId: wrong!.id });
    expect(turn.feedback.outcome).toBe("incorrect");
    expect(turn.feedback.hintLevel).toBe(1);
    expect(turn.finished).toBe(false);

    runner = turn.runner.answer({ optionId: correctId(content) }).runner;
    expect(runner.view().progress.index).toBe(2);
  });

  it("awards stars by independent success across the run", () => {
    const content = toEngineContent(payload());
    const runner = startEngine(content);
    const first = runner.answer({ optionId: correctId(content, 0) });
    const second = first.runner.answer({ optionId: correctId(content, 1) });
    expect(second.finished).toBe(true);
    expect(second.runner.summarize()).toEqual({ correctCount: 2, totalItems: 2, stars: 3 });
  });
});
