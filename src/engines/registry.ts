import type { EngineDefinition } from "./types";

/**
 * Engine registry (T4.1): engines register themselves by type and the
 * scheduler looks them up by type only. This file intentionally knows nothing
 * about any concrete engine — adding an engine is a pure registration, with
 * zero changes here (Modularity P0 evidence).
 */

const engines = new Map<string, EngineDefinition>();

/** Register an engine implementation under its type key. */
export function registerEngine(engine: EngineDefinition): void {
  if (!engine.type) {
    throw new Error("Engine definition requires a non-empty type");
  }
  if (engines.has(engine.type)) {
    throw new Error(`Engine already registered: ${engine.type}`);
  }
  engines.set(engine.type, engine);
}

/** Look up a registered engine, or null when the type is unknown. */
export function getEngine(type: string): EngineDefinition | null {
  return engines.get(type) ?? null;
}

export function hasEngine(type: string): boolean {
  return engines.has(type);
}

/** Registered types, e.g. for teacher-side engine pickers (PRD F10). */
export function registeredEngineTypes(): string[] {
  return [...engines.keys()];
}
