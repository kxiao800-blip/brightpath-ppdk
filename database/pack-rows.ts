import type { SeedPack } from "./preset-packs";

// The Oracle seed and the lesson tests consume the same ordered rows.
export function packRows(pack: SeedPack) {
  let order = 0;
  return pack.groups.flatMap((group, index) => {
    const groupId = String(index + 1);
    return [
      {
        kind: "PROMPT" as const, groupId, order: order++,
        promptEn: group.promptEn, promptMs: group.promptMs ?? null,
        imageUrl: group.imageUrl ?? null,
        answerValue: group.count === undefined ? null : String(group.count),
        isCorrect: false,
      },
      ...group.options.map((option) => ({
        kind: "OPTION" as const, groupId, order: order++,
        promptEn: option.promptEn ?? null, promptMs: option.promptMs ?? null,
        imageUrl: option.imageUrl ?? null,
        answerValue: option.value ?? option.promptEn ?? null,
        isCorrect: option.isCorrect ?? false,
      })),
    ];
  });
}
