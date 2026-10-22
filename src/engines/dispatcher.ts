import { getEngine } from "./registry";
import type {
  EngineAnswer,
  EngineContent,
  EngineFeedback,
  EngineResult,
  EngineSession,
  EngineView,
} from "./types";

/**
 * Engine dispatcher (T4.1): the only path the player uses to run an activity.
 * It resolves the implementation from the registry by `engineType` and binds
 * the opaque session to it. There is deliberately no engine-specific branch
 * here — adding an engine is a registration, not an edit to this file.
 */

export class EngineNotRegisteredError extends Error {
  constructor(type: string) {
    super(`No engine registered for type: ${type}`);
    this.name = "EngineNotRegisteredError";
  }
}

export interface EngineTurn {
  runner: EngineRunner;
  feedback: EngineFeedback;
  finished: boolean;
}

export interface EngineRunner {
  readonly type: string;
  readonly session: EngineSession;
  view(): EngineView;
  answer(answer: EngineAnswer): EngineTurn;
  summarize(): EngineResult;
}

function bind(type: string, session: EngineSession): EngineRunner {
  const engine = getEngine(type);
  if (!engine) throw new EngineNotRegisteredError(type);

  return {
    type,
    session,
    view: () => engine.view(session),
    answer: (answer: EngineAnswer) => {
      const result = engine.evaluate(session, answer);
      return {
        runner: bind(type, result.session),
        feedback: result.feedback,
        finished: result.finished,
      };
    },
    summarize: () => engine.summarize(session),
  };
}

/** Start a practice run for the given content. */
export function startEngine(content: EngineContent): EngineRunner {
  const engine = getEngine(content.engineType);
  if (!engine) throw new EngineNotRegisteredError(content.engineType);
  return bind(content.engineType, engine.createSession(content));
}
