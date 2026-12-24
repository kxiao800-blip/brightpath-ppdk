import { describe, expect, it } from "vitest";
import { CONTENT_PACKS } from "../../database/preset-packs";
import { registerBuiltInEngines } from "@/engines";
import { COLORS, isColorName } from "@/engines/color-match";
import { startEngine } from "@/engines/dispatcher";
import type { EngineContent } from "@/engines/types";
import { categoryFor, isLearningCategory, LEARNING_CATEGORIES } from "@/lib/learning-category";

registerBuiltInEngines();

function content(answers: string[]): EngineContent {
  return {
    activityId: "colors",
    titleEn: "Color Match",
    titleMs: null,
    revision: 1,
    engineType: "COLOR_MATCH",
    difficulty: "NORMAL",
    questions: answers.map((answer, q) => {
      const base = {
        groupId: `g${q}`,
        promptMs: null,
        imageUrl: null,
        audioUrl: null,
      };
      const names = [answer, ...["red", "blue", "green"].filter((n) => n !== answer).slice(0, 2)];
      return {
        groupId: `g${q}`,
        prompt: {
          ...base, id: `p${q}`, kind: "PROMPT" as const, order: 0,
          promptEn: answer, answerValue: null, isCorrect: false,
        },
        options: names.map((name, i) => ({
          ...base, id: `${q}-${name}`, kind: "OPTION" as const, order: i + 1,
          promptEn: name, answerValue: name, isCorrect: name === answer,
        })),
      };
    }),
  };
}

describe("Color Match engine", () => {
  it("shows the target colour and one swatch per option", () => {
    const view = startEngine(content(["yellow"])).view();
    expect(view.promptMode).toBe("swatch");
    expect(view.promptSwatch).toEqual(COLORS.yellow);
    expect(view.options.map((option) => option.swatch?.name).sort()).toEqual([
      "blue", "red", "yellow",
    ]);
  });

  it("never relies on colour alone: every colour has its own pattern and name", () => {
    const patterns = Object.values(COLORS).map((color) => color.pattern);
    expect(new Set(patterns).size).toBe(patterns.length);
    for (const option of startEngine(content(["red"])).view().options) {
      expect(option.ariaLabel).toBe(option.swatch?.name);
    }
  });

  it("uses the shared hints and scoring", () => {
    let runner = startEngine(content(["red", "blue"]));
    let turn = runner.answer({ optionId: "0-blue" });
    expect(turn.feedback).toMatchObject({ outcome: "incorrect", hintLevel: 1 });
    turn = turn.runner.answer({ optionId: "0-green" });
    expect(turn.feedback).toMatchObject({ hintLevel: 2, hintedOptionId: "0-red" });
    turn = turn.runner.answer({ optionId: "0-red" });
    runner = turn.runner.answer({ optionId: "1-blue" }).runner;
    expect(runner.summarize()).toEqual({ correctCount: 2, totalItems: 2, stars: 3 });
  });
});

describe("learning areas", () => {
  it("covers literacy, numeracy, thinking, communication and daily living", () => {
    expect(Object.keys(LEARNING_CATEGORIES)).toHaveLength(5);
    expect(categoryFor("COUNTING")).toBe("NUMERACY");
    expect(isLearningCategory("toString")).toBe(false);
  });

  it("gives every preset pack an area, and every area at least one pack", () => {
    const used = new Set(CONTENT_PACKS.map((pack) => pack.category));
    expect([...used].sort()).toEqual(Object.keys(LEARNING_CATEGORIES).sort());
  });

  it("ships a Color Match pack made only of known colours", () => {
    const pack = CONTENT_PACKS.find((item) => item.engineType === "COLOR_MATCH");
    expect(pack).toBeDefined();
    for (const group of pack!.groups) {
      for (const option of group.options) expect(isColorName(option.value ?? option.promptEn ?? "")).toBe(true);
    }
  });
});
