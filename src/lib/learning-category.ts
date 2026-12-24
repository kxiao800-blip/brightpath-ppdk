import type { EngineType, LearningCategory } from "@/lib/entities";

/** The learning areas named in the case study, in the order they are shown. */
export const LEARNING_CATEGORIES: Record<LearningCategory, { label: string; hint: string }> = {
  LITERACY: { label: "Literacy", hint: "Letters and words" },
  NUMERACY: { label: "Numeracy", hint: "Numbers and counting" },
  COGNITIVE: { label: "Thinking", hint: "Shapes, colours and puzzles" },
  COMMUNICATION: { label: "Communication", hint: "Listening and understanding" },
  LIVING_SKILLS: { label: "Daily living", hint: "Family, body and everyday things" },
};

const USUAL_CATEGORY: Record<EngineType, LearningCategory> = {
  PAIRING: "LITERACY",
  LISTEN_PICK: "COMMUNICATION",
  COUNTING: "NUMERACY",
  PUZZLE: "COGNITIVE",
  COLOR_MATCH: "COGNITIVE",
};

/** Learning area an engine normally trains; teachers can choose another one. */
export function categoryFor(engine: EngineType): LearningCategory {
  return USUAL_CATEGORY[engine];
}

export function isLearningCategory(value: string): value is LearningCategory {
  return Object.hasOwn(LEARNING_CATEGORIES, value);
}
