import { hasEngine, registerEngine } from "./registry";
import { pairing } from "./pairing";
import { listenPick } from "./listen-pick";
import { counting } from "./counting";

/**
 * Composition root: the only place that knows which engines exist. The
 * player imports this module once so registration happens before any
 * dispatcher lookup. New engines are added here and nowhere else.
 */
const builtInEngines = [pairing, listenPick, counting];

export function registerBuiltInEngines(): void {
  for (const engine of builtInEngines) {
    if (!hasEngine(engine.type)) registerEngine(engine);
  }
}
