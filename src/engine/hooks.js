/**
 * Extensible tool registry for Chess 2.
 * In classic mode no tools are registered, so all hooks act as clean pass-throughs.
 *
 * Future tools can register:
 * {
 *   id: 'portal-swap',
 *   name: 'Tausch',
 *   description: '...',
 *   charges: 1,
 *   canUse(state, color, context) -> boolean,
 *   applyTool(state, color, payload) -> nextState,
 *   modifyLegalMoves(state, moves) -> moves,
 *   onBeforeMove(state, move) -> move | null,
 *   onAfterMove(state, move) -> state,
 * }
 */
export class ToolRegistry {
  constructor() {
    this._tools = new Map();
  }

  registerTool(toolDef) {
    if (!toolDef || !toolDef.id) {
      throw new Error("Tool definition must include an 'id'.");
    }
    this._tools.set(toolDef.id, toolDef);
    return this;
  }

  unregisterTool(id) {
    return this._tools.delete(id);
  }

  getTool(id) {
    return this._tools.get(id) || null;
  }

  listTools() {
    return Array.from(this._tools.values());
  }

  hasActiveTools() {
    return this._tools.size > 0;
  }

  canUseTool(id, state, color, context = {}) {
    const tool = this._tools.get(id);
    if (!tool) return false;
    if (typeof tool.canUse === "function") {
      return Boolean(tool.canUse(state, color, context));
    }
    return true;
  }

  applyTool(id, state, color, payload = {}) {
    const tool = this._tools.get(id);
    if (!tool) {
      throw new Error(`Unknown tool: ${id}`);
    }
    if (typeof tool.applyTool !== "function") {
      throw new Error(`Tool '${id}' does not implement applyTool().`);
    }
    return tool.applyTool(state, color, payload);
  }

  modifyLegalMoves(state, moves) {
    let current = moves;
    for (const tool of this._tools.values()) {
      if (typeof tool.modifyLegalMoves === "function") {
        current = tool.modifyLegalMoves(state, current);
      }
    }
    return current;
  }

  onBeforeMove(state, move) {
    let current = move;
    for (const tool of this._tools.values()) {
      if (typeof tool.onBeforeMove === "function") {
        current = tool.onBeforeMove(state, current);
        if (!current) return null;
      }
    }
    return current;
  }

  onAfterMove(state, move) {
    let current = state;
    for (const tool of this._tools.values()) {
      if (typeof tool.onAfterMove === "function") {
        current = tool.onAfterMove(current, move);
      }
    }
    return current;
  }
}

export function createDefaultToolRegistry() {
  return new ToolRegistry();
}
