import { existsSync, readFileSync } from "node:fs";
import { presetCover } from "@/lib/activity-covers";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTENT_PACKS } from "../../database/preset-packs";

/**
 * Guards the 2026-10-25 content rewrite requested by the user:
 *  - picture questions ask for a WORD (never the same picture twice),
 *  - listening questions show picture answers but no prompt picture,
 *  - every question has exactly one correct answer,
 *  - every picture referenced by a pack exists in the bundled gallery.
 */
describe("preset content packs", () => {
  it("fills two rows in each area with distinct covers and questions", () => {
    const areas = new Map<string, number>();
    const pictures = new Set<string>();
    const questions = new Map<string, string>();
    const sw = readFileSync("public/sw.js", "utf8");
    for (const pack of CONTENT_PACKS) {
      areas.set(pack.category, (areas.get(pack.category) ?? 0) + 1);
      const cover = presetCover(pack.titleEn);
      expect(cover, pack.titleEn).toBeTruthy();
      expect(sw).toContain(`"${cover}"`);
      const svg = readFileSync("public" + cover, "utf8");
      expect(pictures.has(svg), pack.titleEn).toBe(false);
      pictures.add(svg);
      for (const group of pack.groups) {
        // Changing distractors alone does not make a new question.
        const key = JSON.stringify([group.promptEn, group.imageUrl, group.count,
          group.options.find(option => option.isCorrect)]);
        expect(questions.get(key), pack.titleEn + " / " + group.promptEn).toBeUndefined();
        questions.set(key, pack.titleEn);
      }
    }
    expect([...areas.values()]).toEqual([16, 16, 16, 16, 16]);
    expect(questions.size).toBe(484);
  });

  it("has unique titles and at least one question per pack", () => {
    const titles = CONTENT_PACKS.map((pack) => pack.titleEn);
    expect(new Set(titles).size).toBe(titles.length);
    for (const pack of CONTENT_PACKS) {
      expect(pack.groups.length, pack.titleEn).toBeGreaterThan(0);
    }
  });

  it("never repeats the prompt picture among the optional pictures", () => {
    for (const pack of CONTENT_PACKS) {
      if (pack.engineType !== "PAIRING") continue;
      for (const [index, group] of pack.groups.entries()) {
        const label = `${pack.titleEn} #${index + 1}`;
        expect(group.imageUrl, label).toBeTruthy();
        // Picture → word: the answers are text, so the child reads a word
        // instead of tapping a duplicate of the picture above.
        for (const option of group.options) {
          expect(option.imageUrl, label).toBeUndefined();
        }
      }
    }
  });

  it("asks listening questions to pick a picture without showing one", () => {
    for (const pack of CONTENT_PACKS) {
      if (pack.engineType !== "LISTEN_PICK") continue;
      for (const [index, group] of pack.groups.entries()) {
        const label = `${pack.titleEn} #${index + 1}`;
        expect(group.imageUrl, label).toBeUndefined();
        expect(group.promptEn, label).toBeTruthy();
        for (const option of group.options) {
          expect(option.imageUrl, label).toBeTruthy();
        }
      }
    }
  });

  it("gives every question exactly one correct answer", () => {
    for (const pack of CONTENT_PACKS) {
      if (pack.engineType === "PUZZLE") continue;
      for (const [index, group] of pack.groups.entries()) {
        const label = `${pack.titleEn} #${index + 1}`;
        expect(group.options.filter((option) => option.isCorrect).length, label).toBe(1);
      }
    }
  });

  it("keeps counting answers consistent with the drawn objects", () => {
    for (const pack of CONTENT_PACKS) {
      if (pack.engineType !== "COUNTING") continue;
      for (const [index, group] of pack.groups.entries()) {
        const label = `${pack.titleEn} #${index + 1}`;
        expect(group.count, label).toBeGreaterThanOrEqual(1);
        expect(group.count, label).toBeLessThanOrEqual(10);
        const correct = group.options.find((option) => option.isCorrect);
        expect(correct?.value, label).toBe(String(group.count));
      }
    }
  });

  it("only references bundled gallery pictures", () => {
    const urls = new Set<string>();
    for (const pack of CONTENT_PACKS) {
      for (const group of pack.groups) {
        if (group.imageUrl) urls.add(group.imageUrl);
        for (const option of group.options) {
          if (option.imageUrl) urls.add(option.imageUrl);
        }
      }
    }
    for (const url of urls) {
      expect(url.startsWith("/gallery/"), url).toBe(true);
      expect(
        existsSync(resolve(process.cwd(), "public", url.replace(/^\//, ""))),
        url,
      ).toBe(true);
    }
  });
});
