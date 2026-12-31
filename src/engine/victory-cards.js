import { COLORS, PIECE_VALUES, PIECES } from "./constants.js";
import { cloneState } from "./state.js";
import { findKing } from "./rules.js";

const CENTER_SQUARES = [27, 28, 35, 36]; // d5, e5, d4, e4

function countOwnPieces(board, color, predicate) {
  let n = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p && p.color === color && predicate(p, sq >> 3, sq & 7, sq)) n++;
  }
  return n;
}

function getMaterialDiff(board, color) {
  let own = 0;
  let enemy = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || p.type === PIECES.KING) continue;
    const v = Math.round((PIECE_VALUES[p.type] || 0) / 100);
    if (p.color === color) own += v;
    else enemy += v;
  }
  return own - enemy;
}

export const VICTORY_CARD_POOL = Object.freeze([
  {
    id: "king_of_the_hill",
    name: "König des Hügels",
    icon: "👑",
    description: "Bringe deinen König auf ein Zentralfeld (d4, e4, d5 oder e5).",
    check(state, color) {
      const kSq = findKing(state.board, color);
      const ok = CENTER_SQUARES.includes(kSq);
      return { achieved: ok, progressText: ok ? "Erreicht!" : "0 / 1", ratio: ok ? 1 : 0 };
    },
  },
  {
    id: "pawn_storm",
    name: "Bauern-Invasion",
    icon: "⚔",
    description: "Habe gleichzeitig 2 eigene Bauern auf deiner 6. oder 7. Reihe.",
    check(state, color) {
      const n = countOwnPieces(
        state.board,
        color,
        (p, r) =>
          p.type === PIECES.PAWN &&
          (color === COLORS.WHITE ? r === 1 || r === 2 : r === 5 || r === 6)
      );
      return { achieved: n >= 2, progressText: `${Math.min(n, 2)} / 2`, ratio: Math.min(1, n / 2) };
    },
  },
  {
    id: "knight_outpost",
    name: "Ritter-Dominanz",
    icon: "🐴",
    description: "Habe gleichzeitig 2 eigene Springer in der gegnerischen Hälfte.",
    check(state, color) {
      const n = countOwnPieces(
        state.board,
        color,
        (p, r) => p.type === PIECES.KNIGHT && (color === COLORS.WHITE ? r <= 3 : r >= 4)
      );
      return { achieved: n >= 2, progressText: `${Math.min(n, 2)} / 2`, ratio: Math.min(1, n / 2) };
    },
  },
  {
    id: "queen_hunter",
    name: "Königsmörder",
    icon: "🗡",
    description: "Schlage die gegnerische Dame.",
    check(state, color) {
      const ok = Boolean((state.captured?.[color] || []).includes(PIECES.QUEEN));
      return { achieved: ok, progressText: ok ? "Erreicht!" : "0 / 1", ratio: ok ? 1 : 0 };
    },
  },
  {
    id: "triple_check",
    name: "Dreifach-Schach",
    icon: "⚡",
    description: "Gib deinem Gegner insgesamt 3-mal Schach.",
    check(state, color) {
      const n = state.victoryStats?.checksGiven?.[color] || 0;
      return { achieved: n >= 3, progressText: `${Math.min(n, 3)} / 3`, ratio: Math.min(1, n / 3) };
    },
  },
  {
    id: "center_control",
    name: "Herr der Mitte",
    icon: "🎯",
    description: "Besetze 3 der 4 Zentralfelder (d4, e4, d5, e5) mit eigenen Figuren.",
    check(state, color) {
      let n = 0;
      for (const sq of CENTER_SQUARES) {
        if (state.board[sq]?.color === color) n++;
      }
      return { achieved: n >= 3, progressText: `${Math.min(n, 3)} / 3`, ratio: Math.min(1, n / 3) };
    },
  },
  {
    id: "rook_invasion",
    name: "Turm-Belagerung",
    icon: "🏰",
    description: "Bringe einen eigenen Turm auf die 7. oder 8. Reihe des Gegners.",
    check(state, color) {
      const n = countOwnPieces(
        state.board,
        color,
        (p, r) => p.type === PIECES.ROOK && (color === COLORS.WHITE ? r <= 1 : r >= 6)
      );
      return { achieved: n >= 1, progressText: `${Math.min(n, 1)} / 1`, ratio: n >= 1 ? 1 : 0 };
    },
  },
  {
    id: "material_crusher",
    name: "Material-Übermacht",
    icon: "💰",
    description: "Erreiche einen Materialvorsprung von mindestens +8 Punkten.",
    check(state, color) {
      const diff = Math.max(0, getMaterialDiff(state.board, color));
      return {
        achieved: diff >= 8,
        progressText: `+${Math.min(diff, 8)} / +8`,
        ratio: Math.min(1, diff / 8),
      };
    },
  },
  {
    id: "capture_spree",
    name: "Beutezug",
    icon: "🔥",
    description: "Schlage insgesamt mindestens 6 gegnerische Figuren.",
    check(state, color) {
      const n = (state.captured?.[color] || []).length;
      return { achieved: n >= 6, progressText: `${Math.min(n, 6)} / 6`, ratio: Math.min(1, n / 6) };
    },
  },
  {
    id: "diagonal_masters",
    name: "Läufer-Hoheit",
    icon: "⛪",
    description: "Habe gleichzeitig beide eigenen Läufer in der gegnerischen Hälfte.",
    check(state, color) {
      const n = countOwnPieces(
        state.board,
        color,
        (p, r) => p.type === PIECES.BISHOP && (color === COLORS.WHITE ? r <= 3 : r >= 4)
      );
      return { achieved: n >= 2, progressText: `${Math.min(n, 2)} / 2`, ratio: Math.min(1, n / 2) };
    },
  },
  {
    id: "backrank_raid",
    name: "Fahnenjagd",
    icon: "🚩",
    description: "Bringe gleichzeitig 2 eigene Figuren auf die Grundreihe des Gegners.",
    check(state, color) {
      const targetRow = color === COLORS.WHITE ? 0 : 7;
      const n = countOwnPieces(state.board, color, (_, r) => r === targetRow);
      return { achieved: n >= 2, progressText: `${Math.min(n, 2)} / 2`, ratio: Math.min(1, n / 2) };
    },
  },
  {
    id: "promotion_glory",
    name: "Krönungsmarsch",
    icon: "🌟",
    description: "Wandle mindestens 1 eigenen Bauern um (Zug oder Karte).",
    check(state, color) {
      const n = state.victoryStats?.promotions?.[color] || 0;
      return { achieved: n >= 1, progressText: `${Math.min(n, 1)} / 1`, ratio: n >= 1 ? 1 : 0 };
    },
  },
]);

export function getVictoryCardDef(id) {
  return VICTORY_CARD_POOL.find((c) => c.id === id) || null;
}

export function dealVictoryCards(count = 3) {
  const pool = VICTORY_CARD_POOL.map((c) => c.id);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, Math.min(count, pool.length)));
}

export function assignVictoryCards(state, whiteIds = [], blackIds = []) {
  const next = cloneState(state);
  next.victoryCards = {
    w: whiteIds.slice(),
    b: blackIds.slice(),
  };
  return next;
}

export function evaluateVictoryCard(state, color, cardId) {
  const def = getVictoryCardDef(cardId);
  if (!def) return { achieved: false, progressText: "-", ratio: 0 };
  return def.check(state, color);
}

/**
 * Checks if either player has completed one of their victory cards.
 * Checks `preferredColor` first (usually the player who just acted).
 */
export function checkVictoryCards(state, preferredColor = null) {
  const order =
    preferredColor === COLORS.BLACK
      ? [COLORS.BLACK, COLORS.WHITE]
      : [COLORS.WHITE, COLORS.BLACK];

  for (const color of order) {
    const ids = state.victoryCards?.[color] || [];
    for (const id of ids) {
      const def = getVictoryCardDef(id);
      if (!def) continue;
      if (def.check(state, color).achieved) {
        return { winner: color, card: def };
      }
    }
  }
  return null;
}
