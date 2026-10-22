import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { registerBuiltInEngines } from "../../src/engines";
import { startEngine, EngineNotRegisteredError } from "../../src/engines/dispatcher";
import {
  getEngine,
  hasEngine,
  registerEngine,
  registeredEngineTypes,
} from "../../src/engines/registry";
import { starsFor } from "../../src/engines/scoring";
import {
  toEngineContent,
  type RawActivityItem,
  type StudentActivityContent,
} from "../../src/engines/content";
import type { EngineDefinition, EngineSession } from "../../src/engines/types";

/**
 * T4.1 + T4.2 acceptance:
 *  - engines register by type and the dispatcher resolves them from the
 *    registry alone (no concrete engine names in scheduling code)
 *  - a mock engine can be registered and run end to end through the
 *    dispatcher: init -> view -> evaluate -> score
 *  - unknown engine types fail loudly
 */

interface MockState {
  content: { questions: Array<{ groupId: string; prompt: RawActivityItem; options: RawActivityItem[] }> };
  index: number;
  correct: number;
}

const mockEngine: EngineDefinition = {
  type: "MOCK",
  label: "Mock engine",
  createSession(content): EngineSession {
    return { content, index: 0, correct: 0 } satisfies MockState;
  },
  view(session) {
    const state = session as MockState;
    const question = state.content.questions[state.index];
    return {
      kind: "choice-grid",
      columns: 2,
      promptImageUrl: question?.prompt.imageUrl ?? null,
      promptAudioUrl: null,
      promptEn: null,
      progress: { index: state.index + 1, total: state.content.questions.length },
      hintLevel: 0,
      hintedOptionId: null,
      options: (question?.options ?? []).map((option) => ({
        id: option.id,
        imageUrl: option.imageUrl,
        label: null,
        ariaLabel: "option",
      })),
    };
  },
  evaluate(session, answer) {
    const state = { ...(session as MockState) };
    const question = state.content.questions[state.index];
    const chosen = question?.options.find((option) => option.id === answer.optionId);
    if (!question || !chosen) {
      return {
        session: state,
        feedback: {
          outcome: "incorrect",
          hintLevel: 0,
          hintedOptionId: null,
          correctOptionId: null,
        },
        finished: false,
      };
    }
    if (chosen.isCorrect) state.correct += 1;
    state.index += 1;
    return {
      session: state,
      feedback: {
        outcome: chosen.isCorrect ? "correct" : "incorrect",
        hintLevel: 0,
        hintedOptionId: null,
        correctOptionId: chosen.isCorrect ? chosen.id : null,
      },
      finished: state.index >= state.content.questions.length,
    };
  },
  summarize(session) {
    const state = session as MockState;
    const total = state.content.questions.length;
    return { correctCount: state.correct, totalItems: total, stars: starsFor(state.correct, total) };
  },
};

const option = (
  id: string,
  groupId: string,
  order: number,
  isCorrect: boolean,
): RawActivityItem => ({
  id,
  kind: "OPTION",
  groupId,
  order,
  promptEn: id,
  promptMs: null,
  imageUrl: `/gallery/${id}.svg`,
  audioUrl: null,
  answerValue: id,
  isCorrect,
});

const prompt = (id: string, groupId: string, order: number): RawActivityItem => ({
  id,
  kind: "PROMPT",
  groupId,
  order,
  promptEn: id,
  promptMs: null,
  imageUrl: `/gallery/${id}.svg`,
  audioUrl: null,
  answerValue: null,
  isCorrect: false,
});

function mockPayload(): StudentActivityContent {
  return {
    assignmentId: "assignment-mock",
    activityId: "activity-mock",
    titleEn: "Mock activity",
    titleMs: null,
    engineType: "MOCK",
    revision: 1,
    difficulty: "NORMAL",
    items: [
      prompt("cat", "1", 0),
      option("cat", "1", 1, true),
      option("dog", "1", 2, false),
      option("fish", "1", 3, false),
      prompt("apple", "2", 4),
      option("apple", "2", 5, true),
      option("ball", "2", 6, false),
      option("star", "2", 7, false),
    ],
  };
}

beforeAll(() => {
  if (!hasEngine("MOCK")) registerEngine(mockEngine);
});

describe("engine registry (T4.1)", () => {
  it("registers engines by type and resolves them", () => {
    expect(hasEngine("MOCK")).toBe(true);
    expect(getEngine("MOCK")?.label).toBe("Mock engine");
    expect(registeredEngineTypes()).toContain("MOCK");
    expect(getEngine("UNKNOWN")).toBeNull();
  });

  it("rejects a duplicate registration for the same type", () => {
    expect(() => registerEngine({ ...mockEngine })).toThrow(/already registered/i);
  });

  it("fails loudly when the dispatcher meets an unregistered type", () => {
    expect(() =>
      startEngine({
        activityId: "x",
        titleEn: "x",
        titleMs: null,
        revision: 1,
        engineType: "NOT_REGISTERED",
        difficulty: "NORMAL",
        questions: [],
      }),
    ).toThrow(EngineNotRegisteredError);
  });

  it("registers the built-in engines through the composition root", () => {
    registerBuiltInEngines();
    expect(hasEngine("PAIRING")).toBe(true);
    expect(hasEngine("LISTEN_PICK")).toBe(true);
    expect(hasEngine("COUNTING")).toBe(true);
  });
});

describe("dispatcher with a mock engine (T4.2, P0 evidence)", () => {
  it("runs a full registered session: init, view, evaluate, score", () => {
    const content = toEngineContent(mockPayload());
    let runner = startEngine(content);

    expect(runner.view().progress).toEqual({ index: 1, total: 2 });
    expect(runner.view().options).toHaveLength(3);

    // First question answered correctly, second incorrectly.
    const firstCorrect = content.questions[0].options.find((o) => o.isCorrect);
    const secondWrong = content.questions[1].options.find((o) => !o.isCorrect);
    expect(firstCorrect && secondWrong).toBeTruthy();

    const turn1 = runner.answer({ optionId: firstCorrect!.id });
    expect(turn1.feedback.outcome).toBe("correct");
    expect(turn1.finished).toBe(false);
    runner = turn1.runner;

    const turn2 = runner.answer({ optionId: secondWrong!.id });
    expect(turn2.feedback.outcome).toBe("incorrect");
    expect(turn2.finished).toBe(true);
    runner = turn2.runner;

    expect(runner.summarize()).toEqual({ correctCount: 1, totalItems: 2, stars: 2 });
  });

  it("keeps scheduling code free of concrete engine names", () => {
    const scheduler = readFileSync(
      resolve(process.cwd(), "src/engines/dispatcher.ts"),
      "utf8",
    );
    const registry = readFileSync(
      resolve(process.cwd(), "src/engines/registry.ts"),
      "utf8",
    );

    for (const source of [scheduler, registry]) {
      expect(source).not.toMatch(/\b(PAIRING|LISTEN_PICK|COUNTING|PUZZLE)\b/);
      expect(source).not.toMatch(/from\s+["']\.\/(pairing|listen-pick|counting|puzzle)["']/);
    }
  });
});
