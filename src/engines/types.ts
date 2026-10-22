/**
 * Activity engine contract (T4.1, PRD F4) — the stable interface every
 * learning engine implements. The scheduler (dispatcher.ts) only ever talks
 * to this contract, so adding a new engine never touches scheduling, scoring
 * or sync code (Modularity P0 evidence, T4.2).
 *
 * Lifecycle (PRD F4 "init / render / evaluate / feedback"):
 *   createSession  — init: build the ordered question list for one practice run
 *   view           — render: derive the child-facing view model from the session
 *   evaluate       — evaluate + feedback: apply a tap, return feedback and the
 *                    next session; correct answers advance the question
 *   summarize      — score: correctCount / totalItems / stars for persistence
 *
 * Hint escalation (PRD F4, no penalties):
 *   level 0 = none
 *   level 1 = gentle highlight of the prompt area
 *   level 2 = the correct option blinks (hintedOptionId is exposed)
 *   level 3 = automatic demonstration; the question is marked "guided" and the
 *             child still taps the answer to continue
 * Stars: 1 = participation, 2 = >=50% independent, 3 = >=80% independent.
 */

export type EngineHintLevel = 0 | 1 | 2 | 3;

export type EngineDifficulty = "EASY" | "NORMAL";

export interface EngineContentItem {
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

/** One question: exactly one PROMPT item plus its OPTION items. */
export interface EngineQuestion {
  groupId: string;
  prompt: EngineContentItem;
  options: EngineContentItem[];
}

/** Everything an engine needs to run one activity. */
export interface EngineContent {
  activityId: string;
  titleEn: string;
  titleMs: string | null;
  revision: number;
  engineType: string;
  difficulty: EngineDifficulty;
  questions: EngineQuestion[];
}

/**
 * Engine-owned session state. Opaque on purpose: only the owning engine reads
 * or writes it, so engines stay independent of each other.
 */
export type EngineSession = unknown;

export interface EngineOptionView {
  id: string;
  imageUrl: string | null;
  label: string | null;
  ariaLabel: string;
}

/**
 * How the prompt is presented. The player renders each mode with the same
 * generic components: a picture to match (image), a speaker to listen to
 * (listen), or repeated objects to count (count).
 */
export type EnginePromptMode = "image" | "listen" | "count";

/** Child-facing view model, rendered by the generic activity player. */
export interface EngineView {
  kind: "choice-grid";
  columns: 2 | 3;
  /** Defaults to "image" when omitted. */
  promptMode?: EnginePromptMode;
  promptImageUrl: string | null;
  promptAudioUrl: string | null;
  promptEn: string | null;
  /** Malay prompt text, read by TTS when a Malay voice is installed. */
  promptMs?: string | null;
  /** Number of objects to show for "count" prompts. */
  promptCount?: number | null;
  progress: { index: number; total: number };
  hintLevel: EngineHintLevel;
  /** Option to blink/reveal when hintLevel >= 2. */
  hintedOptionId: string | null;
  options: EngineOptionView[];
}

export interface EngineAnswer {
  optionId: string;
}

export interface EngineFeedback {
  outcome: "correct" | "incorrect";
  hintLevel: EngineHintLevel;
  hintedOptionId: string | null;
  correctOptionId: string | null;
}

export interface EngineResult {
  correctCount: number;
  totalItems: number;
  stars: 1 | 2 | 3;
}

export interface EngineEvaluation {
  session: EngineSession;
  feedback: EngineFeedback;
  finished: boolean;
}

export interface EngineDefinition {
  /** Registry key; matches Activity.engineType (PRD §9.1). */
  readonly type: string;
  /** Human-readable name for teacher-side pickers. */
  readonly label: string;
  createSession(content: EngineContent): EngineSession;
  view(session: EngineSession): EngineView;
  evaluate(session: EngineSession, answer: EngineAnswer): EngineEvaluation;
  summarize(session: EngineSession): EngineResult;
}
