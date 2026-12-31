import { createDefaultToolRegistry } from "./hooks.js";
import { registerCardHooks } from "./cards.js";
import { chooseBestAction } from "./ai.js";

const toolRegistry = createDefaultToolRegistry();
registerCardHooks(toolRegistry);

self.onmessage = (event) => {
  const { id, state, difficulty, aiUseCards } = event.data || {};
  try {
    const action = chooseBestAction(state, difficulty, toolRegistry, {
      aiUseCards,
    });
    self.postMessage({ id, action });
  } catch (err) {
    self.postMessage({
      id,
      error: err && err.message ? err.message : "KI-Fehler",
    });
  }
};
