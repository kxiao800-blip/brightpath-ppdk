import { repo, withTransaction } from "@/lib/repositories";
import { isContentImageUrl } from "@/lib/gallery";
import type { ServiceResult } from "@/lib/services/binding";
import type { EngineType, LearningCategory } from "@/lib/entities";
import { categoryFor, isLearningCategory } from "@/lib/learning-category";
import { isColorName } from "@/engines/color-match";

/**
 * Teacher content CRUD (T8.4, PRD F10 P0).
 *
 * Rules encoded here:
 *  - only registered engines can be authored; a puzzle question is one picture
 *    with no answer options, a colour question is swatches with no pictures
 *  - pictures come from the preset gallery or our authenticated upload route;
 *    arbitrary external URLs remain forbidden
 *  - editing bumps `revision` and rebuilds the items; existing results keep
 *    the revision they were answered at, so reports never rewrite history
 *  - deleting is a SOFT delete (deletedAt): the activity leaves every child's
 *    queue while assignment/result/best history stays intact
 *
 * Metadata and items change in one transaction, so a child can never load a
 * half-saved activity.
 */

const MAX_TITLE_LENGTH = 60;
const MAX_PROMPT_LENGTH = 120;
const MAX_GROUPS = 8;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 4;

const AUTHORABLE_ENGINES: EngineType[] = [
  "PAIRING",
  "LISTEN_PICK",
  "COUNTING",
  "PUZZLE",
  "COLOR_MATCH",
];
const NUMBER_VALUES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

export interface ContentOptionInput {
  textEn?: string;
  textMs?: string;
  imageUrl?: string | null;
  value?: string | null;
  correct?: boolean;
}

export interface ContentGroupInput {
  promptEn?: string;
  promptMs?: string;
  imageUrl?: string | null;
  count?: number | null;
  options?: ContentOptionInput[];
}

export interface ContentInput {
  titleEn?: string;
  titleMs?: string | null;
  engineType?: string;
  /** Learning area; defaults to the usual area of the engine. */
  category?: string;
  groups?: ContentGroupInput[];
}

export interface NormalizedOption {
  textEn: string | null;
  textMs: string | null;
  imageUrl: string | null;
  value: string | null;
  correct: boolean;
}

export interface NormalizedGroup {
  promptEn: string;
  promptMs: string | null;
  imageUrl: string | null;
  count: number | null;
  options: NormalizedOption[];
}

export interface NormalizedContent {
  titleEn: string;
  titleMs: string | null;
  engineType: EngineType;
  category: LearningCategory;
  groups: NormalizedGroup[];
}

export interface ActivityEditorData {
  id: string;
  titleEn: string;
  titleMs: string | null;
  engineType: string;
  category: LearningCategory;
  revision: number;
  source: string;
  deletedAt: string | null;
  assignedCount: number;
  groups: NormalizedGroup[];
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined || value === null) return null;
  const trimmed = text(value);
  if (trimmed.length > max) return undefined;
  return trimmed.length > 0 ? trimmed : null;
}

/** Pure validation: shared by create and edit so both paths behave alike. */
export function normalizeContent(
  input: ContentInput,
): { ok: true; data: NormalizedContent } | { ok: false; error: string } {
  const engineType = text(input.engineType) as EngineType;
  if (!AUTHORABLE_ENGINES.includes(engineType)) {
    return {
      ok: false,
      error: `engineType must be one of ${AUTHORABLE_ENGINES.join(", ")}`,
    };
  }
  const category = input.category ?? categoryFor(engineType);
  if (!isLearningCategory(category)) {
    return { ok: false, error: "Choose a valid learning area" };
  }
  const isPuzzle = engineType === "PUZZLE";

  const titleEn = text(input.titleEn);
  if (!titleEn || titleEn.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `English title is required (max ${MAX_TITLE_LENGTH} characters)`,
    };
  }
  const titleMs = optionalText(input.titleMs, MAX_TITLE_LENGTH);
  if (titleMs === undefined) {
    return { ok: false, error: `Malay title is too long (max ${MAX_TITLE_LENGTH})` };
  }

  const groups = Array.isArray(input.groups) ? input.groups : [];
  if (groups.length === 0 || groups.length > MAX_GROUPS) {
    return { ok: false, error: `Add between 1 and ${MAX_GROUPS} questions` };
  }

  const normalized: NormalizedGroup[] = [];
  for (const [index, group] of groups.entries()) {
    const label = `Question ${index + 1}`;
    const promptEn = text(group?.promptEn);
    if (!promptEn || promptEn.length > MAX_PROMPT_LENGTH) {
      return {
        ok: false,
        error: `${label}: text is required (max ${MAX_PROMPT_LENGTH} characters)`,
      };
    }
    const promptMs = optionalText(group?.promptMs, MAX_PROMPT_LENGTH);
    if (promptMs === undefined) {
      return { ok: false, error: `${label}: Malay text is too long` };
    }

    const rawOptions = Array.isArray(group?.options) ? group.options : [];
    if (!isPuzzle) {
      if (rawOptions.length < MIN_OPTIONS || rawOptions.length > MAX_OPTIONS) {
        return {
          ok: false,
          error: `${label}: add between ${MIN_OPTIONS} and ${MAX_OPTIONS} answers`,
        };
      }

      const correctCount = rawOptions.filter((option) => option?.correct === true).length;
      if (correctCount !== 1) {
        return { ok: false, error: `${label}: mark exactly one correct answer` };
      }
    }

    let imageUrl: string | null = null;
    let count: number | null = null;
    const options: NormalizedOption[] = [];

    if (engineType === "LISTEN_PICK") {
      imageUrl = null; // the prompt is spoken, never shown
    } else if (engineType === "COLOR_MATCH") {
      imageUrl = null; // the prompt is a swatch of the correct colour
    } else {
      const candidate = group?.imageUrl ?? null;
      if (!isContentImageUrl(candidate)) {
        return { ok: false, error: `${label}: choose a library picture or upload one` };
      }
      imageUrl = candidate;
    }

    if (isPuzzle) {
      // One picture per question; the pieces are derived from it by the engine.
    } else if (engineType === "COUNTING") {
      const parsed = Number(group?.count);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
        return { ok: false, error: `${label}: count must be between 1 and 10` };
      }
      count = parsed;

      const seen = new Set<string>();
      for (const raw of rawOptions) {
        const value = text(raw?.value);
        if (!NUMBER_VALUES.includes(value)) {
          return { ok: false, error: `${label}: answers must be numbers 1-10` };
        }
        if (seen.has(value)) {
          return { ok: false, error: `${label}: answers must be different numbers` };
        }
        seen.add(value);
        if (raw?.correct === true && value !== String(count)) {
          return {
            ok: false,
            error: `${label}: the correct answer must be ${count}`,
          };
        }
        const optionText = optionalText(raw?.textEn, MAX_PROMPT_LENGTH);
        options.push({
          textEn: optionText ?? value,
          textMs: optionalText(raw?.textMs, MAX_PROMPT_LENGTH) ?? null,
          imageUrl: null,
          value,
          correct: raw?.correct === true,
        });
      }
    } else if (engineType === "COLOR_MATCH") {
      const seen = new Set<string>();
      for (const raw of rawOptions) {
        const value = text(raw?.value).toLowerCase();
        if (!isColorName(value)) {
          return { ok: false, error: `${label}: every answer needs a colour` };
        }
        if (seen.has(value)) {
          return { ok: false, error: `${label}: answers must be different colours` };
        }
        seen.add(value);
        options.push({
          textEn: value,
          textMs: optionalText(raw?.textMs, MAX_PROMPT_LENGTH) ?? null,
          imageUrl: null,
          value,
          correct: raw?.correct === true,
        });
      }
    } else if (engineType === "PAIRING" && rawOptions.every((option) => !option?.imageUrl)) {
      const labels = new Set<string>();
      for (const raw of rawOptions) {
        const word = text(raw?.textEn);
        if (!word || word.length > 60 || labels.has(word)) {
          return { ok: false, error: `${label}: enter different words (1-60 characters)` };
        }
        labels.add(word);
        options.push({
          textEn: word, textMs: optionalText(raw?.textMs, MAX_PROMPT_LENGTH) ?? null,
          value: null, imageUrl: null, correct: raw.correct === true,
        });
      }
    } else {
      for (const raw of rawOptions) {
        if (!isContentImageUrl(raw?.imageUrl ?? null)) {
          return { ok: false, error: `${label}: every answer needs a picture` };
        }
        const optionText = optionalText(raw?.textEn, MAX_PROMPT_LENGTH);
        options.push({
          textEn: optionText ?? null,
          textMs: optionalText(raw?.textMs, MAX_PROMPT_LENGTH) ?? null,
          imageUrl: raw?.imageUrl ?? null,
          value: null,
          correct: raw?.correct === true,
        });
      }
    }

    normalized.push({ promptEn, promptMs, imageUrl, count, options });
  }

  return {
    ok: true,
    data: { titleEn, titleMs: titleMs ?? null, engineType, category, groups: normalized },
  };
}

/** Build the ActivityItem rows for one content version. */
function toItemRows(content: NormalizedContent) {
  const rows: Array<{
    kind: "PROMPT" | "OPTION";
    groupId: string;
    order: number;
    promptEn: string | null;
    promptMs: string | null;
    imageUrl: string | null;
    answerValue: string | null;
    isCorrect: boolean;
  }> = [];

  content.groups.forEach((group, groupIndex) => {
    const groupId = String(groupIndex + 1);
    let order = 0;
    rows.push({
      kind: "PROMPT",
      groupId,
      order: order++,
      promptEn: group.promptEn,
      promptMs: group.promptMs,
      imageUrl: group.imageUrl,
      answerValue: group.count === null ? null : String(group.count),
      isCorrect: false,
    });
    for (const option of group.options) {
      rows.push({
        kind: "OPTION",
        groupId,
        order: order++,
        promptEn: option.textEn,
        promptMs: option.textMs,
        imageUrl: option.imageUrl,
        answerValue: option.value,
        isCorrect: option.correct,
      });
    }
  });

  return rows;
}

async function replaceItems(activityId: string, content: NormalizedContent): Promise<void> {
  await repo.activityItem.deleteMany({ where: { activityId } });
  for (const row of toItemRows(content)) {
    await repo.activityItem.create({ data: { activityId, ...row } });
  }
}

export async function createActivity(
  input: ContentInput,
): Promise<ServiceResult<{ id: string; revision: number; questionCount: number }>> {
  const normalized = normalizeContent(input);
  if (!normalized.ok) {
    return { ok: false, status: 400, error: normalized.error };
  }

  const activity = await withTransaction(async () => {
    const created = await repo.learningActivity.create({
      data: {
        titleEn: normalized.data.titleEn,
        titleMs: normalized.data.titleMs,
        engineType: normalized.data.engineType,
        category: normalized.data.category,
        source: "TEACHER_CREATED",
        revision: 1,
      },
      select: { id: true },
    });
    await replaceItems(created.id, normalized.data);
    return created;
  });

  return {
    ok: true,
    data: {
      id: activity.id,
      revision: 1,
      questionCount: normalized.data.groups.length,
    },
  };
}

export async function updateActivity(
  activityId: string | undefined,
  input: ContentInput,
): Promise<ServiceResult<{ id: string; revision: number; questionCount: number }>> {
  const id = activityId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "activityId is required" };
  }

  const existing = await repo.learningActivity.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, revision: true },
  });
  if (!existing) {
    return { ok: false, status: 404, error: "Activity not found" };
  }

  const normalized = normalizeContent(input);
  if (!normalized.ok) {
    return { ok: false, status: 400, error: normalized.error };
  }

  const revision = existing.revision + 1; // baseline fix #2: every edit bumps it
  await withTransaction(async () => {
    await repo.learningActivity.update({
      where: { id: existing.id },
      data: {
        titleEn: normalized.data.titleEn,
        titleMs: normalized.data.titleMs,
        engineType: normalized.data.engineType,
        category: normalized.data.category,
        revision,
      },
    });
    await replaceItems(existing.id, normalized.data);
  });

  return {
    ok: true,
    data: {
      id: existing.id,
      revision,
      questionCount: normalized.data.groups.length,
    },
  };
}

/** Soft delete: child queues lose the card, reports keep the past (T8.4/T8.5). */
export async function deleteActivity(
  activityId: string | undefined,
): Promise<ServiceResult<{ id: string; deletedAt: string }>> {
  const id = activityId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "activityId is required" };
  }

  const existing = await repo.learningActivity.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, status: 404, error: "Activity not found" };
  }

  const deletedAt = new Date();
  await repo.learningActivity.update({ where: { id: existing.id }, data: { deletedAt } });
  return { ok: true, data: { id: existing.id, deletedAt: deletedAt.toISOString() } };
}

/** Editor payload: current metadata plus items re-grouped for the form. */
export async function getActivityForEdit(
  activityId: string | undefined,
): Promise<ServiceResult<ActivityEditorData>> {
  const id = activityId?.trim();
  if (!id) {
    return { ok: false, status: 400, error: "activityId is required" };
  }

  const activity = await repo.learningActivity.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      titleEn: true,
      titleMs: true,
      engineType: true,
      category: true,
      revision: true,
      source: true,
      deletedAt: true,
      items: { orderBy: [{ groupId: "asc" }, { order: "asc" }] },
      assignments: { select: { id: true } },
    },
  });
  if (!activity) {
    return { ok: false, status: 404, error: "Activity not found" };
  }

  const byGroup = new Map<string, typeof activity.items>();
  for (const item of activity.items) {
    const bucket = byGroup.get(item.groupId) ?? [];
    bucket.push(item);
    byGroup.set(item.groupId, bucket);
  }

  const groups: NormalizedGroup[] = [...byGroup.entries()]
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([, items]) => {
      const prompt = items.find((item) => item.kind === "PROMPT");
      const countValue = Number.parseInt(prompt?.answerValue ?? "", 10);
      return {
        promptEn: prompt?.promptEn ?? "",
        promptMs: prompt?.promptMs ?? null,
        imageUrl: prompt?.imageUrl ?? null,
        count: Number.isFinite(countValue) ? countValue : null,
        options: items
          .filter((item) => item.kind === "OPTION")
          .map((item) => ({
            textEn: item.promptEn,
            textMs: item.promptMs,
            imageUrl: item.imageUrl,
            value: item.answerValue,
            correct: item.isCorrect,
          })),
      };
    });

  return {
    ok: true,
    data: {
      id: activity.id,
      titleEn: activity.titleEn,
      titleMs: activity.titleMs,
      engineType: activity.engineType,
      category: activity.category,
      revision: activity.revision,
      source: activity.source,
      deletedAt: activity.deletedAt?.toISOString() ?? null,
      assignedCount: activity.assignments.length,
      groups,
    },
  };
}
