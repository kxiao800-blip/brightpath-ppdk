import { hasEngine, registerEngine } from "./registry";
import { pairing } from "./pairing";

/**
 * Composition root: the only place that knows which engines exist. The
 * player imports this module once so registration happens before any
 * dispatcher lookup. New engines are added here and nowhere else.
 */
export function registerBuiltInEngines(): void {
  if (!hasEngine(pairing.type)) registerEngine(pairing);
}
