import type {
  EngineContent,
  EngineContentItem,
  EngineDifficulty,
  EngineQuestion,
} from "./types";

/**
 * Database content -> engine content (PRD F4 / §9.1).
 *
 * ActivityItem rows are grouped by groupId: one PROMPT item + N OPTION items
 * form one question. Difficulty (set by the teacher, PRD F7) caps how many
 * options the child sees: EASY = 2 (answer + 1 distractor), NORMAL = 3.
 * Groups without a prompt or without a correct option are skipped rather than
 * crashing the player (teacher-created content may be incomplete).
 */

export interface RawActivityItem {
  id: string;
  kind: "PROMPT" | "OPTION";
  groupId: string;
  order: number;
  promptEn: string | null;
  promptMs: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
  answerValue: string | null;
  isCorrect: boolean;
}

export interface StudentActivityContent {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  revision: number;
  difficulty: EngineDifficulty;
  items: RawActivityItem[];
}

export interface StudentActivitySummary {
  assignmentId: string;
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  revision: number;
  difficulty: EngineDifficulty;
  coverImageUrl: string | null;
  /** Best stars ever earned on this assignment (0 = not played yet). */
  bestStars: number;
}

const OPTION_CAP: Record<EngineDifficulty, number> = {
  EASY: 2,
  NORMAL: 3,
};

export function toEngineContent(payload: StudentActivityContent): EngineContent {
  return {
    activityId: payload.activityId,
    titleEn: payload.titleEn,
    titleMs: payload.titleMs,
    revision: payload.revision,
    engineType: payload.engineType,
    difficulty: payload.difficulty,
    questions: buildQuestions(payload.items, payload.difficulty),
  };
}

function buildQuestions(
  items: RawActivityItem[],
  difficulty: EngineDifficulty,
): EngineQuestion[] {
  const byGroup = new Map<string, EngineContentItem[]>();
  for (const item of [...items].sort((a, b) => a.order - b.order)) {
    const bucket = byGroup.get(item.groupId) ?? [];
    bucket.push(item);
    byGroup.set(item.groupId, bucket);
  }

  const questions: EngineQuestion[] = [];
  for (const [groupId, groupItems] of byGroup) {
    const prompt = groupItems.find((item) => item.kind === "PROMPT");
    const options = groupItems.filter((item) => item.kind === "OPTION");
    // A prompt-only group is a valid question for engines that do not offer
    // options (puzzle). Choice engines always author options, so their groups
    // still require exactly one correct answer.
    if (!prompt) continue;
    if (options.length > 0 && !options.some((option) => option.isCorrect)) continue;
    questions.push({
      groupId,
      prompt,
      options: rotate(
        limitOptions(options, difficulty),
        groupId,
      ),
    });
  }
  return questions;
}

/** Keep the correct option plus as many distractors as the level allows. */
function limitOptions(
  options: EngineContentItem[],
  difficulty: EngineDifficulty,
): EngineContentItem[] {
  const cap = OPTION_CAP[difficulty];
  if (options.length <= cap) return options;
  const correct = options.filter((option) => option.isCorrect);
  const distractors = options.filter((option) => !option.isCorrect);
  return [...correct, ...distractors].slice(0, cap);
}

/**
 * Deterministic rotation so the correct answer is not always in the same
 * position after distractors are trimmed; stable across renders and tests.
 */
function rotate<T>(list: T[], groupId: string): T[] {
  if (list.length < 2) return list;
  const last = groupId.charCodeAt(groupId.length - 1);
  const offset = last % list.length;
  return [...list.slice(offset), ...list.slice(0, offset)];
}
