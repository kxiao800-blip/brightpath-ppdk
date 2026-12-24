import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { EXTRA_PACKS } from "../../database/learning-packs";
import { packRows } from "../../database/pack-rows";
import { registerBuiltInEngines } from "@/engines";
import { toEngineContent } from "@/engines/content";
import { startEngine } from "@/engines/dispatcher";
import { normalizeContent } from "@/lib/services/content";

registerBuiltInEngines();
const sw = readFileSync("public/sw.js", "utf8");

for (const pack of EXTRA_PACKS) {
  it(pack.titleEn + " supports both levels, offline pictures and teacher edits", () => {
    const items = packRows(pack).map(row => ({ ...row, id: String(row.order), audioUrl: null }));
    for (const row of items) {
      if (row.imageUrl) expect(sw).toContain('"' + row.imageUrl + '"');
    }
    const edited = normalizeContent({
      ...pack,
      groups: pack.groups.map(g => ({
        ...g, options: g.options.map(o => ({ ...o, textEn: o.promptEn, correct: !!o.isCorrect })),
      })),
    });
    expect(edited.ok).toBe(true);
    for (const difficulty of ["EASY", "NORMAL"] as const) {
      const content = toEngineContent({
        ...pack, items, difficulty, revision: 1, activityId: "test", assignmentId: "test",
      });
      expect(content.questions).toHaveLength(pack.groups.length);
      let runner = startEngine(content);
      for (const q of content.questions) {
        const view = runner.view();
        expect(new Set(view.options.map(o => o.ariaLabel)).size).toBe(difficulty === "EASY" ? 2 : 3);
        const answer = q.options.filter(o => o.isCorrect);
        expect(answer).toHaveLength(1);
        const wrong = q.options.find(o => !o.isCorrect)!;
        const practice = startEngine({ ...content, questions: [q] });
        expect(practice.answer({ optionId: wrong.id }).feedback.outcome).toBe("incorrect");
        const turn = runner.answer({ optionId: answer[0].id });
        expect(turn.feedback.outcome).toBe("correct");
        runner = turn.runner;
      }
      expect(runner.summarize().stars).toBe(3);
    }
  });
}
