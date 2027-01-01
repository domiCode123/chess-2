import { algToSq } from "./constants.js";
import { loadFEN, getRepetitionKey } from "./state.js";
import { applyMove, findLegalMove } from "./rules.js";
import { playCard } from "./cards.js";

// Store the initial hands and resolved actions. Serializing every snapshot would
// duplicate the position counters and grow quadratically with game length.
export function saveActions(state) {
  const initial = state.history[0] ?? state;
  return {
    tools: initial.tools,
    victoryCards: initial.victoryCards,
    actions: state.moves.map((move, i) => ({
      ...(move.isCard ? { cardId: move.cardId, payload: move.payload } : { uci: move.uci }),
      clocks: state.history[i].clocks,
    })),
  };
}

export function replayActions(saved, hasClock, registry) {
  let state = loadFEN(saved.initialFen);
  state.hasClock = hasClock;
  state.tools = saved.tools ?? state.tools;
  state.victoryCards = saved.victoryCards ?? state.victoryCards;
  state.positionCounts = { [getRepetitionKey(state)]: 1 };

  // Older saves only recorded ordinary moves and the final hand.
  const actions = saved.actions ?? saved.uciMoves.map((uci) => ({ uci }));
  for (const { cardId, payload, uci, clocks } of actions) {
    if (cardId) {
      state = playCard(state, state.turn, cardId, payload, registry);
    } else {
      const move = findLegalMove(state, algToSq(uci.slice(0, 2)), algToSq(uci.slice(2, 4)),
        uci[4] ?? null, registry);
      if (!move) throw new Error("Unvollständiger Spielstand");
      state = applyMove(state, move, registry);
    }
    if (clocks) state.history.at(-1).clocks = clocks;
  }
  if (!saved.actions && saved.victoryStats) state.victoryStats = saved.victoryStats;
  return state;
}
