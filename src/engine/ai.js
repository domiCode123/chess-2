import { COLORS, PIECE_VALUES, PIECES, oppositeColor } from "./constants.js";
import { getPositionKey } from "./state.js";
import {
  applyMove,
  generateLegalMoves,
  isInCheck,
  isSquareAttacked,
} from "./rules.js";
import {
  getCardDef,
  getCardStatus,
  getValidCardTargets,
  playCard,
} from "./cards.js";

// Piece-Square Tables from White's perspective (index 0 = a8, 63 = h1)
const PST_PAWN = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_KNIGHT = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  0,  0,  0,  0,-20,-40,
 -30,  0, 10, 15, 15, 10,  0,-30,
 -30,  5, 15, 20, 20, 15,  5,-30,
 -30,  0, 15, 20, 20, 15,  0,-30,
 -30,  5, 10, 15, 15, 10,  5,-30,
 -40,-20,  0,  5,  5,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50,
];

const PST_BISHOP = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  0,  0,  0,  0,  0,  0,-10,
 -10,  0,  5, 10, 10,  5,  0,-10,
 -10,  5,  5, 10, 10,  5,  5,-10,
 -10,  0, 10, 10, 10, 10,  0,-10,
 -10, 10, 10, 10, 10, 10, 10,-10,
 -10,  5,  0,  0,  0,  0,  5,-10,
 -20,-10,-10,-10,-10,-10,-10,-20,
];

const PST_ROOK = [
   0,  0,  0,  0,  0,  0,  0,  0,
   5, 10, 10, 10, 10, 10, 10,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  0,  5,  5,  0,  0,  0,
];

const PST_QUEEN = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  0,  0,  0,  0,  0,-10,
 -10,  0,  5,  5,  5,  5,  0,-10,
  -5,  0,  5,  5,  5,  5,  0, -5,
   0,  0,  5,  5,  5,  5,  0, -5,
 -10,  5,  5,  5,  5,  5,  0,-10,
 -10,  0,  5,  0,  0,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_KING = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0,  0,  0,  0, 20, 20,
  20, 30, 10,  0,  0, 10, 30, 20,
];

const PST_MAP = {
  [PIECES.PAWN]: PST_PAWN,
  [PIECES.KNIGHT]: PST_KNIGHT,
  [PIECES.BISHOP]: PST_BISHOP,
  [PIECES.ROOK]: PST_ROOK,
  [PIECES.QUEEN]: PST_QUEEN,
  [PIECES.KING]: PST_KING,
};

export const DIFFICULTY_PROFILES = Object.freeze({
  easy: {
    maxDepth: 1,
    timeBudgetMs: 120,
    quiescenceDepth: 0,
    jitter: 95,
    cardUseChance: 0.25,
    cardGainThreshold: 120,
  },
  medium: {
    maxDepth: 3,
    timeBudgetMs: 350,
    quiescenceDepth: 2,
    jitter: 22,
    cardUseChance: 0.55,
    cardGainThreshold: 70,
  },
  hard: {
    maxDepth: 5,
    timeBudgetMs: 900,
    quiescenceDepth: 4,
    jitter: 0,
    cardUseChance: 0.9,
    cardGainThreshold: 40,
  },
});

const MATE_SCORE = 100000;
const TT_MAX_SIZE = 40000;
const TT_EXACT = 0;
const TT_LOWER = 1;
const TT_UPPER = 2;

function getProfile(difficulty) {
  return DIFFICULTY_PROFILES[difficulty] || DIFFICULTY_PROFILES.medium;
}

function evaluateBoard(state) {
  let score = 0;
  const board = state.board;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const base = PIECE_VALUES[p.type] || 0;
    const pst = PST_MAP[p.type];
    const tableSq = p.color === COLORS.WHITE ? sq : 63 - sq;
    const positional = pst ? pst[tableSq] : 0;

    if (p.color === COLORS.WHITE) {
      score += base + positional;
    } else {
      score -= base + positional;
    }
  }

  return score;
}

function moveKey(m) {
  return `${m.from}-${m.to}-${m.promotion || ""}`;
}

function scoreMove(move, ttBestKey) {
  if (ttBestKey && moveKey(move) === ttBestKey) return 1000000;
  let s = 0;
  if (move.captured) {
    s += 10000 + 10 * (PIECE_VALUES[move.captured] || 0) - (PIECE_VALUES[move.piece] || 0);
  }
  if (move.promotion) {
    s += 8000 + (PIECE_VALUES[move.promotion] || 0);
  }
  if (move.castle) {
    s += 600;
  }
  return s;
}

function orderMoves(moves, ttBestKey = null) {
  return moves.slice().sort((a, b) => scoreMove(b, ttBestKey) - scoreMove(a, ttBestKey));
}

function ttKey(state) {
  const mods = state.boardModifiers ? Object.keys(state.boardModifiers).length : 0;
  return `${getPositionKey(state)}|${state.ply || 0}|${mods}|${state.extraTurnFor || ""}`;
}

function createSearchContext(profile) {
  return {
    tt: new Map(),
    deadline: performance.now() + profile.timeBudgetMs,
    aborted: false,
    nodes: 0,
    qDepth: profile.quiescenceDepth,
  };
}

function checkAbort(ctx) {
  if ((ctx.nodes & 255) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
  }
  return ctx.aborted;
}

function quiescence(state, alpha, beta, qLeft, colorSign, toolRegistry, ctx) {
  ctx.nodes++;
  if (checkAbort(ctx)) return 0;

  const inCheck = isInCheck(state, state.turn);
  const moves = generateLegalMoves(state, toolRegistry);
  if (moves.length === 0) {
    return inCheck ? -MATE_SCORE : 0;
  }

  let standPat = colorSign * evaluateBoard(state);
  if (!inCheck) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  }

  if (qLeft <= 0) {
    return inCheck ? standPat : alpha;
  }

  const tactical = inCheck
    ? moves
    : moves.filter((m) => m.captured || m.promotion);
  if (tactical.length === 0) return alpha;

  const ordered = orderMoves(tactical);
  for (let i = 0; i < ordered.length; i++) {
    const next = applyMove(state, ordered[i], toolRegistry, {
      computeSAN: false,
      skipHistory: true,
    });
    const nextSign = next.turn === COLORS.WHITE ? 1 : -1;
    const score =
      next.turn === state.turn
        ? quiescence(next, alpha, beta, qLeft - 1, nextSign, toolRegistry, ctx)
        : -quiescence(next, -beta, -alpha, qLeft - 1, nextSign, toolRegistry, ctx);

    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(state, depth, alpha, beta, colorSign, toolRegistry, ctx) {
  ctx.nodes++;
  if (checkAbort(ctx)) return 0;

  const origAlpha = alpha;
  const key = ttKey(state);
  const cached = ctx.tt.get(key);
  let ttBestKey = null;

  if (cached) {
    ttBestKey = cached.bestKey || null;
    if (cached.depth >= depth) {
      if (cached.flag === TT_EXACT) return cached.score;
      if (cached.flag === TT_LOWER && cached.score > alpha) alpha = cached.score;
      else if (cached.flag === TT_UPPER && cached.score < beta) beta = cached.score;
      if (alpha >= beta) return cached.score;
    }
  }

  const moves = generateLegalMoves(state, toolRegistry);
  if (moves.length === 0) {
    if (isInCheck(state, state.turn)) {
      return -MATE_SCORE - depth;
    }
    return 0; // stalemate
  }

  if (depth === 0) {
    if (ctx.qDepth > 0) {
      return quiescence(state, alpha, beta, ctx.qDepth, colorSign, toolRegistry, ctx);
    }
    return colorSign * evaluateBoard(state);
  }

  const ordered = orderMoves(moves, ttBestKey);
  let best = -Infinity;
  let bestKey = moveKey(ordered[0]);

  for (let i = 0; i < ordered.length; i++) {
    const move = ordered[i];
    const next = applyMove(state, move, toolRegistry, {
      computeSAN: false,
      skipHistory: true,
    });
    const nextSign = next.turn === COLORS.WHITE ? 1 : -1;
    const val =
      next.turn === state.turn
        ? negamax(next, depth - 1, alpha, beta, nextSign, toolRegistry, ctx)
        : -negamax(next, depth - 1, -beta, -alpha, nextSign, toolRegistry, ctx);

    if (ctx.aborted) return 0;
    if (val > best) {
      best = val;
      bestKey = moveKey(move);
    }
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
  }

  if (ctx.tt.size < TT_MAX_SIZE) {
    let flag = TT_EXACT;
    if (best <= origAlpha) flag = TT_UPPER;
    else if (best >= beta) flag = TT_LOWER;
    ctx.tt.set(key, { depth, score: best, flag, bestKey });
  }

  return best;
}

/**
 * Evaluates a candidate Chess 2 card play for the active side.
 * Returns { cardId, payload, gain } or null.
 */
export function chooseCardAction(state, difficulty = "medium", toolRegistry = null) {
  const profile = getProfile(difficulty);
  const color = state.turn;
  const enemy = oppositeColor(color);
  const hand = state.tools?.[color] || [];
  if (hand.length === 0 || state.cardUsedThisTurn) return null;

  const colorSign = color === COLORS.WHITE ? 1 : -1;
  const baseEval = colorSign * evaluateBoard(state);

  let best = null;

  for (const entry of hand) {
    if (entry.used) continue;
    const status = getCardStatus(state, color, entry.id);
    if (!status.canUse) continue;
    const def = getCardDef(entry.id);
    if (!def || !def.rule) continue;
    const rule = def.rule;

    // 1. No-target cards
    if (def.targetMode === "none") {
      try {
        const after = playCard(state, color, entry.id, {}, toolRegistry);
        const rawGain = colorSign * evaluateBoard(after) - baseEval;
        let bonus = 0;
        if (rule.type === "draw") bonus = 85 * (rule.count || 1);
        else if (rule.type === "card_lock") bonus = 90;
        else if (rule.type === "sabotage") bonus = 110;
        else if (rule.type === "tempo") bonus = 105;
        else if (rule.type === "refresh_one") bonus = 95;
        else if (rule.type === "king_evac") bonus = 160;
        else if (rule.type === "global_home") bonus = rawGain > 0 ? 40 : -20;
        else if (rule.type === "sacrifice_draw") bonus = rawGain > -200 ? 60 : -150;
        else if (rule.type === "shield" || rule.type === "freeze") bonus = 85;
        else if (rule.type === "wall") bonus = 55;
        else if (rule.type === "clock_bonus") bonus = 20;

        const gain = rawGain + bonus;
        if (!best || gain > best.gain) {
          best = { cardId: entry.id, payload: {}, gain };
        }
      } catch {
        // skip invalid card
      }
      continue;
    }

    if (def.targetMode === "two_own_pieces") {
      const pairs = new Set();
      for (const sq1 of getValidCardTargets(state, color, entry.id)) {
        for (const sq2 of getValidCardTargets(state, color, entry.id, sq1)) {
          const key = Math.min(sq1, sq2) * 64 + Math.max(sq1, sq2);
          if (pairs.has(key)) continue;
          pairs.add(key);
          const payload = { sq1, sq2 };
          const after = playCard(state, color, entry.id, payload, toolRegistry);
          let gain = colorSign * evaluateBoard(after) - baseEval;
          if (after.winner === color) gain += 100000;
          if (!best || gain > best.gain) best = { cardId: entry.id, payload, gain };
        }
      }
      continue;
    }

    // 2. Single-square target cards (sample top candidates for speed)
    if (def.targetMode === "single_square") {
      const targets = getValidCardTargets(state, color, entry.id);
      if (targets.length === 0) continue;

      let ranked = targets;
      if (rule.type === "shield") {
        // Prefer threatened or high-value pieces
        ranked = targets
          .slice()
          .sort((a, b) => {
            const aAtk = isSquareAttacked(state.board, a, enemy, state) ? 1000 : 0;
            const bAtk = isSquareAttacked(state.board, b, enemy, state) ? 1000 : 0;
            const aVal = PIECE_VALUES[state.board[a]?.type] || 0;
            const bVal = PIECE_VALUES[state.board[b]?.type] || 0;
            return bAtk + bVal - (aAtk + aVal);
          })
          .slice(0, 3);
      } else if (rule.type === "freeze" || rule.type === "demote_enemy") {
        ranked = targets
          .slice()
          .sort((a, b) => {
            const aVal = PIECE_VALUES[state.board[a]?.type] || 0;
            const bVal = PIECE_VALUES[state.board[b]?.type] || 0;
            return bVal - aVal;
          })
          .slice(0, 3);
      } else {
        ranked = targets.slice(0, 4);
      }

      for (const sq of ranked) {
        try {
          const after = playCard(state, color, entry.id, { sq }, toolRegistry);
          let gain = colorSign * evaluateBoard(after) - baseEval;
          if (rule.type === "shield") {
            const p = state.board[sq];
            const threatened = isSquareAttacked(state.board, sq, enemy, state);
            gain += threatened ? (PIECE_VALUES[p?.type] || 0) * 0.65 : 25;
          } else if (rule.type === "freeze") {
            const p = state.board[sq];
            gain += (PIECE_VALUES[p?.type] || 0) * 0.28;
          } else if (rule.type === "promote_in_place") {
            gain += 120;
          } else if (rule.type === "recall") {
            gain += 90;
          } else if (rule.type === "wall") {
            gain += 45;
          }
          if (!best || gain > best.gain) {
            best = { cardId: entry.id, payload: { sq }, gain };
          }
        } catch {
          // skip invalid target
        }
      }
    }
  }

  if (!best || best.gain < profile.cardGainThreshold) return null;
  if (Math.random() > profile.cardUseChance) return null;
  return best;
}

/**
 * Picks a legal move using Iterative Deepening + Alpha-Beta + Quiescence + TT.
 */
export function chooseBestMove(state, difficulty = "medium", toolRegistry = null) {
  const moves = generateLegalMoves(state, toolRegistry);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const profile = getProfile(difficulty);
  const ctx = createSearchContext(profile);
  const colorSign = state.turn === COLORS.WHITE ? 1 : -1;

  let bestMove = orderMoves(moves)[0];
  let prevBestKey = moveKey(bestMove);

  for (let depth = 1; depth <= profile.maxDepth; depth++) {
    if (performance.now() >= ctx.deadline && depth > 1) break;
    const ordered = orderMoves(moves, prevBestKey);
    let depthBestMove = null;
    let depthBestScore = -Infinity;
    const scored = [];

    for (let i = 0; i < ordered.length; i++) {
      const move = ordered[i];
      const next = applyMove(state, move, toolRegistry, {
        computeSAN: false,
        skipHistory: true,
      });
      const nextSign = next.turn === COLORS.WHITE ? 1 : -1;
      let score =
        next.turn === state.turn
          ? negamax(next, depth - 1, -Infinity, Infinity, nextSign, toolRegistry, ctx)
          : -negamax(next, depth - 1, -Infinity, Infinity, nextSign, toolRegistry, ctx);

      if (ctx.aborted) break;

      if (profile.jitter > 0 && depth === profile.maxDepth) {
        score += (Math.random() * 2 - 1) * profile.jitter;
      }
      scored.push({ move, score });
      if (score > depthBestScore) {
        depthBestScore = score;
        depthBestMove = move;
      }
    }

    if (ctx.aborted) break;
    if (depthBestMove) {
      const top = scored.filter((item) => item.score >= depthBestScore - 1);
      bestMove = top[Math.floor(Math.random() * top.length)].move;
      prevBestKey = moveKey(bestMove);
    }
  }

  return bestMove;
}

/**
 * Combined AI decision entry point (used by ai-worker.js).
 * Returns { kind: "card", cardId, payload } or { kind: "move", move }.
 */
export function chooseBestAction(
  state,
  difficulty = "medium",
  toolRegistry = null,
  options = {}
) {
  const aiUseCards = options.aiUseCards !== false;

  if (aiUseCards) {
    const cardPick = chooseCardAction(state, difficulty, toolRegistry);
    if (cardPick) {
      return {
        kind: "card",
        cardId: cardPick.cardId,
        payload: cardPick.payload,
        gain: Math.round(cardPick.gain),
      };
    }
  }

  const move = chooseBestMove(state, difficulty, toolRegistry);
  return {
    kind: "move",
    move,
  };
}

export function getMaterialAdvantage(board) {
  let white = 0;
  let black = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.type === PIECES.KING) continue;
    const v = Math.round(PIECE_VALUES[p.type] / 100);
    if (p.color === COLORS.WHITE) white += v;
    else black += v;
  }
  return white - black;
}
