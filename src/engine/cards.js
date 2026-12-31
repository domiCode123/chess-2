import {
  COLORS,
  PIECE_VALUES,
  PIECES,
  oppositeColor,
  rcToSq,
  sqToAlg,
  sqToRC,
} from "./constants.js";
import { cloneState, createSnapshot, getPositionKey, makePiece } from "./state.js";
import {
  evaluateGameStatus,
  findKing,
  isInCheck,
  isSquareAttacked,
  isWallAt,
  leavesKingInCheck,
} from "./rules.js";
import {
  CARD_CATEGORIES,
  CARD_DIFFICULTIES,
  CARD_POOL,
} from "./cards-catalog.js";

export { CARD_CATEGORIES, CARD_DIFFICULTIES, CARD_POOL };

const KNIGHT_OFFSETS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const CAMEL_OFFSETS = [
  [-3, -1], [-3, 1], [-1, -3], [-1, 3],
  [1, -3], [1, 3], [3, -1], [3, 1],
];

const DIAG1_OFFSETS = [
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

const DIAG2_OFFSETS = [
  [-2, -2], [-2, 2], [2, -2], [2, 2],
];

const ORTHO1_OFFSETS = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

const HOME_SQUARES = {
  n: { w: [57, 62], b: [1, 6] },     // b1/g1, b8/g8
  r: { w: [56, 63], b: [0, 7] },     // a1/h1, a8/h8
  b: { w: [58, 61], b: [2, 5] },     // c1/f1, c8/f8
  q: { w: [59], b: [3] },            // d1, d8
};

export function getCardDef(id) {
  return CARD_POOL.find((c) => c.id === id) || null;
}

export function getCardCountForDifficulty(diffKey) {
  return CARD_DIFFICULTIES[diffKey]?.count ?? 4;
}

export const SECRET_DROP_CHANCE = 0.01; // 1 % (ca. 1 in 100 Spielen)

export function dealRandomCards(count, excludeIds = [], options = {}) {
  const excluded = new Set(excludeIds);
  const includeCrazy = options.includeCrazy === true;
  const onlyCategory = options.onlyCategory || null;
  const hasClock = options.hasClock !== false;
  const opponentHasCards = options.opponentHasCards !== false;
  const pool = CARD_POOL.filter((c) => {
    if (excluded.has(c.id)) return false;
    if (onlyCategory) return c.category === onlyCategory;
    if (c.category === "Secret") return false;
    if (!includeCrazy && c.category === "Crazy") return false;
    if (!hasClock && c.rule?.type === "clock_bonus") return false;
    if (!opponentHasCards && (c.rule?.type === "sabotage" || c.rule?.type === "card_lock")) return false;
    return true;
  }).map((c) => c.id);

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, Math.min(count, pool.length)));
}

export function dealDeckForConfig(cardDifficulty, crazyMode = false, options = {}) {
  const count = getCardCountForDifficulty(cardDifficulty);
  const normalIds = count > 0
    ? dealRandomCards(count, [], {
        includeCrazy: false,
        hasClock: options.hasClock,
        opponentHasCards: options.opponentHasCards,
      })
    : [];
  const crazyIds = crazyMode ? dealRandomCards(1, normalIds, { onlyCategory: "Crazy" }) : [];
  const deck = [...normalIds, ...crazyIds];

  // Secret cards ONLY drop via random selection (default 5% = 1 in 20 games)
  if (options.allowSecret && (count > 0 || crazyMode)) {
    const chance =
      typeof options.secretChance === "number" ? options.secretChance : SECRET_DROP_CHANCE;
    if (Math.random() < chance) {
      const secretId = dealRandomCards(1, deck, { onlyCategory: "Secret" })[0];
      if (secretId) {
        if (normalIds.length > 0) {
          deck[normalIds.length - 1] = secretId;
        } else {
          deck.push(secretId);
        }
      }
    }
  }
  return deck;
}

export function assignDecks(state, whiteIds = [], blackIds = []) {
  const next = cloneState(state);
  next.tools = {
    w: whiteIds.map((id) => ({ id, used: false })),
    b: blackIds.map((id) => ({ id, used: false })),
  };
  return next;
}

function sqDistance(a, b) {
  const ra = a >> 3;
  const ca = a & 7;
  const rb = b >> 3;
  const cb = b & 7;
  const dr = ra - rb;
  const dc = ca - cb;
  return dr * dr + dc * dc;
}

function sqManhattan(a, b) {
  return Math.abs((a >> 3) - (b >> 3)) + Math.abs((a & 7) - (b & 7));
}

export function findNearestFreeSquare(board, state, targetSq) {
  if (!board[targetSq] && !isWallAt(state, targetSq)) {
    return targetSq;
  }
  let bestSq = -1;
  let bestD2 = Infinity;
  let bestMan = Infinity;
  for (let sq = 0; sq < 64; sq++) {
    if (board[sq] || isWallAt(state, sq)) continue;
    const d2 = sqDistance(sq, targetSq);
    const man = sqManhattan(sq, targetSq);
    if (d2 < bestD2 || (d2 === bestD2 && man < bestMan)) {
      bestD2 = d2;
      bestMan = man;
      bestSq = sq;
    }
  }
  return bestSq;
}

/**
 * Moves all matching pieces of a type (optionally filtered to one color or one square)
 * back to their starting squares. If a start square is occupied or walled,
 * the piece is placed on the nearest free square to that start square.
 */
function computeHomeReturn(state, pieceType, options = {}) {
  const colorFilter = options.color || null;
  const onlySq = options.onlySq !== undefined ? options.onlySq : -1;
  const board = state.board.map((p) => (p ? { ...p, meta: { ...p.meta } } : null));
  const homes = HOME_SQUARES[pieceType];
  if (!homes) return { board, moved: 0, movesDesc: [] };

  const movedPieces = [];
  const claimed = { w: new Set(), b: new Set() };

  // Collect matching pieces; keep ones already on their own home square
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || p.type !== pieceType) continue;
    if (colorFilter && p.color !== colorFilter) continue;
    if (onlySq >= 0 && sq !== onlySq) continue;

    const myHomes = homes[p.color];
    if (onlySq < 0 && myHomes.includes(sq) && !claimed[p.color].has(sq)) {
      claimed[p.color].add(sq);
    } else {
      movedPieces.push({ fromSq: sq, piece: p });
      board[sq] = null;
    }
  }

  let moved = 0;
  const movesDesc = [];

  for (const item of movedPieces) {
    const myHomes = homes[item.piece.color];
    const availableHomes = myHomes.filter((h) => !claimed[item.piece.color].has(h));
    const pool = availableHomes.length > 0 ? availableHomes : myHomes;

    // Pick closest home square to the piece's current square
    let chosenHome = pool[0];
    let bestD = sqDistance(item.fromSq, chosenHome);
    for (let i = 1; i < pool.length; i++) {
      const d = sqDistance(item.fromSq, pool[i]);
      if (d < bestD) {
        bestD = d;
        chosenHome = pool[i];
      }
    }
    claimed[item.piece.color].add(chosenHome);

    const dest = findNearestFreeSquare(board, state, chosenHome);
    if (dest === -1) {
      board[item.fromSq] = item.piece;
      continue;
    }
    board[dest] = item.piece;
    if (dest !== item.fromSq) {
      moved++;
      movesDesc.push(`${sqToAlg(item.fromSq)}→${sqToAlg(dest)}`);
    }
  }

  return { board, moved, movesDesc };
}

function getMaterialDiffFor(board, color) {
  let own = 0;
  let enemy = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.type === PIECES.KING) continue;
    if (p.color === color) own += PIECE_VALUES[p.type] || 0;
    else enemy += PIECE_VALUES[p.type] || 0;
  }
  return own - enemy;
}

function wouldLeaveKingInCheck(state, color, mutateBoard) {
  const copy = state.board.map((p) => (p ? { ...p, meta: { ...p.meta } } : null));
  mutateBoard(copy);
  const kingSq = findKing(copy, color);
  if (kingSq === -1) return false;
  return isSquareAttacked(copy, kingSq, oppositeColor(color), state);
}

function countPieces(board, color, type) {
  let n = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === type) n++;
  }
  return n;
}

function getRecallableTypeFromList(state, color, types = ["b", "n", "p"]) {
  const enemy = oppositeColor(color);
  const lost = state.captured[enemy] || [];
  for (const t of types) {
    if (lost.includes(t)) return t;
  }
  return null;
}

function filterSquare(sq, rule, color) {
  const { r, c } = sqToRC(sq);
  if (rule.rows && !rule.rows.includes(r)) return false;
  if (rule.files && !rule.files.includes(c)) return false;
  if (rule.enemyBackRank) {
    const enemyBack = color === COLORS.WHITE ? 0 : 7;
    if (r !== enemyBack) return false;
  }
  return true;
}

export function getValidCardTargets(state, color, cardId, firstSq = -1) {
  const def = getCardDef(cardId);
  if (!def || !def.rule) return [];
  const rule = def.rule;
  const board = state.board;
  const enemy = oppositeColor(color);
  const targets = [];

  if (rule.type === "shield" && !rule.multi) {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type === PIECES.KING) continue;
      if (rule.pieces && !rule.pieces.includes(p.type)) continue;
      if (!filterSquare(sq, rule, color)) continue;
      targets.push(sq);
    }
  } else if (rule.type === "freeze" && !rule.multi) {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy || p.type === PIECES.KING) continue;
      if (rule.pieces && !rule.pieces.includes(p.type)) continue;
      if (!filterSquare(sq, rule, color)) continue;
      targets.push(sq);
    }
  } else if (rule.type === "wall" && !rule.multi) {
    for (let sq = 0; sq < 64; sq++) {
      if (board[sq] || isWallAt(state, sq)) continue;
      if (!filterSquare(sq, rule, color)) continue;
      targets.push(sq);
    }
  } else if (rule.type === "boost") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color) continue;
      if (rule.pieces && !rule.pieces.includes(p.type)) continue;
      targets.push(sq);
    }
  } else if (rule.type === "pawn_sprint") {
    const dir = color === COLORS.WHITE ? -1 : 1;
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
      const { r, c } = sqToRC(sq);
      if (r < 2 || r > 5) continue;
      const mid = rcToSq(r + dir, c);
      const dest = rcToSq(r + dir * 2, c);
      if (mid === -1 || dest === -1) continue;
      if (board[mid] || board[dest] || isWallAt(state, mid) || isWallAt(state, dest)) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[dest] = b[sq]; b[sq] = null; })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "swap") {
    const candidates = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type === PIECES.KING) continue;
      if (rule.onlyTypes && !rule.onlyTypes.includes(p.type)) continue;
      const { r } = sqToRC(sq);
      if (p.type === PIECES.PAWN && (r === 0 || r === 7)) continue;
      candidates.push(sq);
    }
    if (firstSq === -1) {
      if (rule.requireType) {
        return candidates.filter((sq) => board[sq].type === rule.requireType);
      }
      return candidates;
    }
    if (!candidates.includes(firstSq)) return [];
    const p1 = board[firstSq];
    if (rule.requireType && p1.type !== rule.requireType) return [];
    for (const sq of candidates) {
      if (sq === firstSq) continue;
      const p2 = board[sq];
      const { r: r1 } = sqToRC(firstSq);
      const { r: r2 } = sqToRC(sq);
      if (p1.type === PIECES.PAWN && (r2 === 0 || r2 === 7)) continue;
      if (p2.type === PIECES.PAWN && (r1 === 0 || r1 === 7)) continue;
      const leaves = wouldLeaveKingInCheck(state, color, (b) => {
        const tmp = b[firstSq];
        b[firstSq] = b[sq];
        b[sq] = tmp;
      });
      if (!leaves) targets.push(sq);
    }
  } else if (rule.type === "piece_home") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== rule.pieceType) continue;
      const res = computeHomeReturn(state, rule.pieceType, { color, onlySq: sq });
      if (res.moved > 0) {
        const kingSq = findKing(res.board, color);
        if (kingSq === -1 || !isSquareAttacked(res.board, kingSq, enemy, state)) {
          targets.push(sq);
        }
      }
    }
  } else if (rule.type === "nudge") {
    const targetColor = rule.target === "enemy" ? enemy : color;
    const dr = color === COLORS.WHITE ? rule.dr : -rule.dr;
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== targetColor || p.type === PIECES.KING) continue;
      if (rule.pieces && !rule.pieces.includes(p.type)) continue;
      const { r, c } = sqToRC(sq);
      const dest =
        rule.dc !== 0
          ? [rcToSq(r + dr, c + rule.dc), rcToSq(r + dr, c - rule.dc)].find(
              (d) => d !== -1 && !board[d] && !isWallAt(state, d)
            )
          : rcToSq(r + dr, c);
      if (dest === undefined || dest === -1 || board[dest] || isWallAt(state, dest)) continue;
      if (p.type === PIECES.PAWN && ((dest >> 3) === 0 || (dest >> 3) === 7)) continue;
      const leaves = wouldLeaveKingInCheck(state, color, (b) => {
        b[dest] = b[sq];
        b[sq] = null;
      });
      if (!leaves) targets.push(sq);
    }
  } else if (rule.type === "promote_in_place") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
      const { r } = sqToRC(sq);
      const dist = color === COLORS.WHITE ? r : 7 - r;
      if (rule.rankOffset.includes(dist)) {
        const leaves = wouldLeaveKingInCheck(state, color, (b) => {
          b[sq] = makePiece(rule.toType, color, p.meta, p.id);
        });
        if (!leaves) targets.push(sq);
      }
    }
  } else if (rule.type === "convert") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== rule.fromType) continue;
      const leaves = wouldLeaveKingInCheck(state, color, (b) => {
        b[sq] = makePiece(rule.toType, color, p.meta, p.id);
      });
      if (!leaves) targets.push(sq);
    }
  } else if (rule.type === "rook_split") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== PIECES.ROOK) continue;
      targets.push(sq);
    }
  } else if (rule.type === "demote_enemy") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy) continue;
      if (p.type === PIECES.KNIGHT || p.type === PIECES.BISHOP) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "recall") {
    const recallable = getRecallableTypeFromList(state, color, rule.types);
    if (!recallable) return [];
    const targetRow = rule.pawnRank
      ? color === COLORS.WHITE ? 6 : 1
      : color === COLORS.WHITE ? 7 : 0;
    for (let c = 0; c < 8; c++) {
      const sq = (targetRow << 3) | c;
      if (board[sq] || isWallAt(state, sq)) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(recallable, color); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "spawn_pawn") {
    const targetRow = color === COLORS.WHITE ? 6 : 1;
    for (let c = 0; c < 8; c++) {
      const sq = (targetRow << 3) | c;
      if (board[sq] || isWallAt(state, sq)) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(PIECES.PAWN, color); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "promote_any_queen") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(PIECES.QUEEN, color, p.meta, p.id); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "spawn_queen") {
    const targetRow = color === COLORS.WHITE ? 7 : 0;
    for (let c = 0; c < 8; c++) {
      const sq = (targetRow << 3) | c;
      if (board[sq] || isWallAt(state, sq)) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(PIECES.QUEEN, color); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "destroy_enemy") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy) continue;
      if (p.type === PIECES.KING || p.type === PIECES.QUEEN) continue;
      if (p.meta?.shieldUntilPly > (state.ply || 0)) continue;
      targets.push(sq);
    }
  } else if (rule.type === "steal_piece") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy) continue;
      if (p.type !== PIECES.KNIGHT && p.type !== PIECES.BISHOP) continue;
      if (p.meta?.shieldUntilPly > (state.ply || 0)) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(p.type, color, {}, p.id); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "secret_golden_pawn") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
      if (!wouldLeaveKingInCheck(state, color, (b) => { b[sq] = makePiece(PIECES.QUEEN, color, p.meta, p.id); })) {
        targets.push(sq);
      }
    }
  } else if (rule.type === "secret_midas") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy) continue;
      if (p.type !== PIECES.ROOK && p.type !== PIECES.BISHOP) continue;
      if (p.meta?.shieldUntilPly > (state.ply || 0)) continue;
      if ((sq >> 3) === 0 || (sq >> 3) === 7) continue;
      targets.push(sq);
    }
  } else if (rule.type === "secret_clone") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== color) continue;
      if (p.type !== PIECES.KNIGHT && p.type !== PIECES.BISHOP) continue;
      if (findNearestFreeSquare(board, state, sq) !== -1) targets.push(sq);
    }
  } else if (rule.type === "secret_hyper_castle") {
    const kSq = findKing(board, color);
    if (kSq !== -1) {
      for (let sq = 0; sq < 64; sq++) {
        const p = board[sq];
        if (!p || p.color !== color || p.type !== PIECES.ROOK) continue;
        const leaves = wouldLeaveKingInCheck(state, color, (b) => {
          const tmp = b[kSq];
          b[kSq] = b[sq];
          b[sq] = tmp;
        });
        if (!leaves) targets.push(sq);
      }
    }
  } else if (rule.type === "waddles") {
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || p.color !== enemy || p.type === PIECES.KING) continue;
      if (p.meta?.shieldUntilPly > (state.ply || 0)) continue;
      targets.push(sq);
    }
  }

  return targets;
}

export function getCardStatus(state, color, cardId) {
  const def = getCardDef(cardId);
  if (!def || !def.rule) return { canUse: false, reason: "Unbekannte Karte" };
  const rule = def.rule;

  const hand = state.tools?.[color] || [];
  const entry = hand.find((c) => c.id === cardId);
  if (!entry) return { canUse: false, reason: "Nicht im Deck" };
  if (entry.used) return { canUse: false, reason: "Bereits benutzt" };

  if (state.turn !== color) return { canUse: false, reason: "Nicht am Zug" };
  if (state.cardUsedThisTurn) return { canUse: false, reason: "1 Karte pro Zug" };
  if ((state.cardLockUntilPly?.[color] || 0) > (state.ply || 0)) {
    return { canUse: false, reason: "Gesperrt" };
  }

  const inCheck = isInCheck(state, color);
  const moveNum = state.fullMoveNumber || 1;
  const matDiff = getMaterialDiffFor(state.board, color);

  if (rule.allowInCheck) {
    if (!inCheck && rule.minMove && moveNum < rule.minMove) {
      return { canUse: false, reason: `Ab Zug ${rule.minMove} / Schach` };
    }
  } else {
    if (rule.noCheck && inCheck) return { canUse: false, reason: "Nicht im Schach" };
    if (rule.minMove && moveNum < rule.minMove) {
      return { canUse: false, reason: `Ab Zug ${rule.minMove}` };
    }
  }
  if (rule.maxMove && moveNum > rule.maxMove) {
    return { canUse: false, reason: `Nur bis Zug ${rule.maxMove}` };
  }
  if (rule.behindOnly && matDiff >= 0) {
    return { canUse: false, reason: "Nur bei Rückstand" };
  }
  if (rule.minDeficit && matDiff > -rule.minDeficit) {
    return { canUse: false, reason: `Rückstand ≥ ${rule.minDeficit / 100}` };
  }

  // Rule-specific checks
  if (rule.type === "global_home") {
    const res = computeHomeReturn(state, rule.pieceType);
    if (res.moved === 0) return { canUse: false, reason: "Bereits am Start" };
    const kingSq = findKing(res.board, color);
    if (kingSq !== -1 && isSquareAttacked(res.board, kingSq, oppositeColor(color), state)) {
      return { canUse: false, reason: "König wäre im Schach" };
    }
    return { canUse: true, reason: "Bereit" };
  }

  if (rule.type === "french_revolution") {
    const ply = state.ply || 0;
    const hasQueen = state.board.some(
      (p) => p && p.type === PIECES.QUEEN && !(p.meta?.shieldUntilPly > ply)
    );
    let canAdvancePawn = false;
    if (!hasQueen) {
      const dir = color === COLORS.WHITE ? -1 : 1;
      for (let sq = 0; sq < 64 && !canAdvancePawn; sq++) {
        const p = state.board[sq];
        if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
        if (p.meta?.frozenUntilPly > ply) continue;
        const { r, c } = sqToRC(sq);
        const destR = r + dir;
        const dest = rcToSq(destR, c);
        if (dest === -1 || state.board[dest] || isWallAt(state, dest)) continue;
        const nextType = destR === 0 || destR === 7 ? PIECES.ROOK : PIECES.PAWN;
        const leaves = wouldLeaveKingInCheck(state, color, (b) => {
          b[dest] = makePiece(nextType, color, p.meta, p.id);
          b[sq] = null;
        });
        if (!leaves) canAdvancePawn = true;
      }
    }
    return hasQueen || canAdvancePawn
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Keine Wirkung" };
  }

  if (rule.type === "global_board") {
    if (rule.op === "demolish" || rule.op === "center_purge") {
      const ply = state.ply || 0;
      const hasWall = Object.keys(state.boardModifiers || {}).some((k) => {
        const mod = state.boardModifiers[k];
        if (!mod || mod.type !== "wall" || mod.untilPly <= ply) return false;
        if (rule.op === "center_purge") return [27, 28, 35, 36].includes(Number(k));
        return true;
      });
      return hasWall ? { canUse: true, reason: "Bereit" } : { canUse: false, reason: "Keine Barriere" };
    }
    if (rule.op === "supernova") {
      const enemy = oppositeColor(color);
      let hasTarget = false;
      for (let r = 3; r <= 4; r++) {
        for (let c = 0; c < 8; c++) {
          const p = state.board[(r << 3) | c];
          if (p && p.color === enemy && p.type === PIECES.PAWN) hasTarget = true;
        }
      }
      return hasTarget ? { canUse: true, reason: "Bereit" } : { canUse: false, reason: "Keine gegn. Bauern in Mitte" };
    }
    if (rule.op === "nuke") {
      const hasNonKing = state.board.some((p) => p && p.type !== PIECES.KING);
      return hasNonKing ? { canUse: true, reason: "Bereit" } : { canUse: false, reason: "Keine Figuren" };
    }
    return { canUse: true, reason: "Bereit" };
  }

  if (rule.type === "king_evac") {
    if (!inCheck) return { canUse: false, reason: "Nur im Schach" };
    return getKingEvacSquares(state, color).length > 0
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Kein sicheres Feld" };
  }

  if (rule.type === "sacrifice_draw") {
    return countPieces(state.board, color, PIECES.QUEEN) > 0
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Keine Dame" };
  }

  if (rule.type === "spawn_pawn") {
    if (countPieces(state.board, color, PIECES.PAWN) > rule.maxOwnPawns) {
      return { canUse: false, reason: `Max. ${rule.maxOwnPawns} Bauern` };
    }
  }

  if (rule.type === "refresh_one") {
    return hand.some((c) => c.used && c.id !== cardId)
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Keine benutzte Karte" };
  }

  if (rule.type === "sabotage") {
    const opp = oppositeColor(color);
    const oppUnused = (state.tools?.[opp] || []).some((c) => !c.used);
    return oppUnused ? { canUse: true, reason: "Bereit" } : { canUse: false, reason: "Gegner hat 0" };
  }

  if (rule.type === "swap") {
    return getValidCardTargets(state, color, cardId).length > 0
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Zu wenig Figuren" };
  }

  if (def.targetMode === "single_square") {
    return getValidCardTargets(state, color, cardId).length > 0
      ? { canUse: true, reason: "Bereit" }
      : { canUse: false, reason: "Kein gültiges Ziel" };
  }

  return { canUse: true, reason: "Bereit" };
}

function getKingEvacSquares(state, color) {
  const kSq = findKing(state.board, color);
  if (kSq === -1) return [];
  const { r, c } = sqToRC(kSq);
  const enemy = oppositeColor(color);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const to = rcToSq(r + dr, c + dc);
      if (to === -1 || state.board[to] || isWallAt(state, to)) continue;
      const leaves = wouldLeaveKingInCheck(state, color, (b) => {
        b[to] = b[kSq];
        b[kSq] = null;
      });
      if (!leaves) out.push(to);
    }
  }
  return out;
}

export function playCard(state, color, cardId, payload = {}, toolRegistry = null) {
  const statusCheck = getCardStatus(state, color, cardId);
  if (!statusCheck.canUse) {
    throw new Error(`Karte nicht spielbar: ${statusCheck.reason}`);
  }
  const def = getCardDef(cardId);
  const rule = def.rule;
  const next = cloneState(state);
  next.history.push(createSnapshot(state));

  // Mark card as used
  const entry = next.tools[color].find((c) => c.id === cardId);
  if (entry) entry.used = true;
  next.cardUsedThisTurn = true;

  let logLabel = `${def.icon} ${def.name}`;
  const ply = next.ply || 0;
  const enemy = oppositeColor(color);
  let endsTurn = def.kind === "move";

  if (rule.type === "global_home") {
    const res = computeHomeReturn(next, rule.pieceType);
    next.board = res.board;
    next.enPassant = -1;
    logLabel += ` (${res.moved} zurück)`;
  } else if (rule.type === "piece_home") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    const res = computeHomeReturn(next, rule.pieceType, { color, onlySq: sq });
    next.board = res.board;
    next.enPassant = -1;
    logLabel += ` (${sqToAlg(sq)})`;
  } else if (rule.type === "global_board") {
    if (rule.op === "mirror_pawns") {
      const pawns = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = next.board[sq];
        if (p && p.type === PIECES.PAWN) pawns.push({ sq, p });
      }
      const nextBoard = next.board.slice();
      for (const { sq } of pawns) nextBoard[sq] = null;
      for (const { sq, p } of pawns) {
        const r = sq >> 3;
        const c = sq & 7;
        const target = (r << 3) | (7 - c);
        if (!nextBoard[target] && !isWallAt(next, target)) {
          nextBoard[target] = p;
        } else {
          nextBoard[sq] = p;
        }
      }
      next.board = nextBoard;
      next.enPassant = -1;
    } else if (rule.op === "gravity_left" || rule.op === "gravity_right") {
      const dc = rule.op === "gravity_left" ? -1 : 1;
      for (let r = 0; r < 8; r++) {
        const order = dc < 0 ? [1, 2, 3, 4, 5, 6, 7] : [6, 5, 4, 3, 2, 1, 0];
        for (const c of order) {
          const sq = (r << 3) | c;
          const p = next.board[sq];
          if (!p || p.type !== PIECES.PAWN) continue;
          const dest = (r << 3) | (c + dc);
          if (!next.board[dest] && !isWallAt(next, dest)) {
            next.board[dest] = p;
            next.board[sq] = null;
          }
        }
      }
      next.enPassant = -1;
    } else if (rule.op === "earthquake") {
      next.boardModifiers = {};
      for (let i = 0; i < 64; i++) {
        const p = next.board[i];
        if (!p || !p.meta) continue;
        delete p.meta.shieldUntilPly;
        delete p.meta.frozenUntilPly;
      }
    } else if (rule.op === "royal_swap_all") {
      for (const col of [COLORS.WHITE, COLORS.BLACK]) {
        const qSq = next.board.findIndex((p) => p && p.color === col && p.type === PIECES.QUEEN);
        const nSq = next.board.findIndex((p) => p && p.color === col && p.type === PIECES.KNIGHT);
        if (qSq !== -1 && nSq !== -1) {
          const tmp = next.board[qSq];
          next.board[qSq] = next.board[nSq];
          next.board[nSq] = tmp;
        }
      }
    } else if (rule.op === "center_purge") {
      for (const sq of [27, 28, 35, 36]) {
        delete next.boardModifiers[sq];
      }
    } else if (rule.op === "cleanse") {
      for (let i = 0; i < 64; i++) {
        const p = next.board[i];
        if (p && p.color === color && p.meta) {
          delete p.meta.frozenUntilPly;
        }
      }
    } else if (rule.op === "shatter_shield") {
      for (let i = 0; i < 64; i++) {
        const p = next.board[i];
        if (p && p.color === enemy && p.meta) {
          delete p.meta.shieldUntilPly;
        }
      }
    } else if (rule.op === "demolish") {
      const k = Object.keys(next.boardModifiers || {})[0];
      if (k !== undefined) delete next.boardModifiers[k];
    } else if (rule.op === "supernova") {
      let removed = 0;
      for (let r = 3; r <= 4; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = (r << 3) | c;
          const p = next.board[sq];
          if (p && p.color === enemy && p.type === PIECES.PAWN && !(p.meta?.shieldUntilPly > ply)) {
            next.captured[color].push(p.type);
            next.board[sq] = null;
            removed++;
          }
        }
      }
      logLabel += ` (${removed} entfernt)`;
    } else if (rule.op === "dimensions_rift") {
      const piecesToFlip = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = next.board[sq];
        if (p && p.type !== PIECES.KING && p.type !== PIECES.PAWN) {
          piecesToFlip.push({ sq, p });
        }
      }
      const nextBoard = next.board.slice();
      for (const { sq } of piecesToFlip) nextBoard[sq] = null;
      for (const { sq, p } of piecesToFlip) {
        const r = sq >> 3;
        const c = sq & 7;
        const target = ((7 - r) << 3) | c;
        if (!nextBoard[target] && !isWallAt(next, target)) {
          nextBoard[target] = p;
        } else {
          const free = findNearestFreeSquare(nextBoard, next, target);
          nextBoard[free !== -1 ? free : sq] = p;
        }
      }
      next.board = nextBoard;
      next.enPassant = -1;
    } else if (rule.op === "nuke") {
      let appliedMutations = [];
      if (Array.isArray(payload.mutations)) {
        for (const mut of payload.mutations) {
          const p = next.board[mut.sq];
          if (!p || p.type === PIECES.KING) continue;
          next.board[mut.sq] = makePiece(mut.type, p.color, p.meta, p.id);
          appliedMutations.push({ sq: mut.sq, type: mut.type });
        }
      } else {
        const allTypes = [PIECES.PAWN, PIECES.KNIGHT, PIECES.BISHOP, PIECES.ROOK, PIECES.QUEEN];
        const shuffle = (arr) => {
          const a = arr.slice();
          for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
          }
          return a;
        };
        const pickRandomType = (oldType, sq) => {
          const r = sq >> 3;
          const allowed = allTypes.filter(
            (t) => t !== oldType && !(t === PIECES.PAWN && (r === 0 || r === 7))
          );
          return allowed[Math.floor(Math.random() * allowed.length)] || PIECES.KNIGHT;
        };

        for (let attempt = 0; attempt < 12; attempt++) {
          const tempBoard = next.board.map((p) => (p ? { ...p, meta: { ...p.meta } } : null));
          const candidateMuts = [];
          for (const col of [COLORS.WHITE, COLORS.BLACK]) {
            const squares = [];
            for (let sq = 0; sq < 64; sq++) {
              const p = tempBoard[sq];
              if (p && p.color === col && p.type !== PIECES.KING) squares.push(sq);
            }
            const chosen = shuffle(squares).slice(0, 3);
            for (const sq of chosen) {
              const old = tempBoard[sq];
              const newType = pickRandomType(old.type, sq);
              tempBoard[sq] = makePiece(newType, old.color, old.meta, old.id);
              candidateMuts.push({ sq, type: newType });
            }
          }
          const kSq = findKing(tempBoard, color);
          if (kSq === -1 || !isSquareAttacked(tempBoard, kSq, enemy, next)) {
            next.board = tempBoard;
            appliedMutations = candidateMuts;
            break;
          }
        }
        // Fallback: mutate only own pieces safely if enemy randomness kept giving check
        if (appliedMutations.length === 0) {
          for (let sq = 0; sq < 64 && appliedMutations.length < 3; sq++) {
            const p = next.board[sq];
            if (!p || p.color !== color || p.type === PIECES.KING) continue;
            const newType = pickRandomType(p.type, sq);
            const prev = next.board[sq];
            next.board[sq] = makePiece(newType, color, p.meta, p.id);
            const kSq = findKing(next.board, color);
            if (kSq !== -1 && isSquareAttacked(next.board, kSq, enemy, next)) {
              next.board[sq] = prev;
            } else {
              appliedMutations.push({ sq, type: newType });
            }
          }
        }
      }
      next.enPassant = -1;
      next.halfMoveClock = 0;
      next._lastMutations = appliedMutations;
      logLabel += ` (${appliedMutations.length} verwandelt)`;
    }
  } else if (rule.type === "shield") {
    const dur = rule.duration || 2;
    if (rule.multi === "all") {
      for (let sq = 0; sq < 64; sq++) {
        const p = next.board[sq];
        if (p && p.color === color && p.type !== PIECES.KING) {
          p.meta.shieldUntilPly = ply + dur;
        }
      }
    } else if (rule.multi === "royal_guard") {
      const kSq = findKing(next.board, color);
      if (kSq !== -1) {
        const { r, c } = sqToRC(kSq);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const sq = rcToSq(r + dr, c + dc);
            if (sq === -1) continue;
            const p = next.board[sq];
            if (p && p.color === color && p.type === PIECES.PAWN) {
              p.meta.shieldUntilPly = ply + dur;
            }
          }
        }
      }
    } else if (rule.multi === "pawn_phalanx") {
      let count = 0;
      for (let r = 3; r <= 4 && count < 3; r++) {
        for (let c = 0; c < 8 && count < 3; c++) {
          const p = next.board[(r << 3) | c];
          if (p && p.color === color && p.type === PIECES.PAWN) {
            p.meta.shieldUntilPly = ply + dur;
            count++;
          }
        }
      }
    } else if (rule.multi === "valuable") {
      let bestSq = -1;
      let bestVal = -1;
      for (let sq = 0; sq < 64; sq++) {
        const p = next.board[sq];
        if (p && p.color === color && p.type !== PIECES.KING) {
          const v = PIECE_VALUES[p.type] || 0;
          if (v > bestVal) { bestVal = v; bestSq = sq; }
        }
      }
      if (bestSq !== -1) next.board[bestSq].meta.shieldUntilPly = ply + dur;
    } else {
      const sq = payload.sq;
      if (!getValidCardTargets(state, color, cardId).includes(sq)) {
        throw new Error("Ungültiges Ziel für Schild.");
      }
      next.board[sq].meta.shieldUntilPly = ply + dur;
      logLabel += ` (${sqToAlg(sq)})`;
    }
  } else if (rule.type === "freeze") {
    const dur = rule.duration || 2;
    if (rule.multi === "all") {
      for (let sq = 0; sq < 64; sq++) {
        const p = next.board[sq];
        if (p && p.color === enemy && p.type !== PIECES.KING) {
          p.meta.frozenUntilPly = ply + dur;
        }
      }
    } else if (rule.multi === "center") {
      for (let r = 2; r <= 5; r++) {
        for (let c = 2; c <= 5; c++) {
          const p = next.board[(r << 3) | c];
          if (p && p.color === enemy && p.type !== PIECES.KING) {
            p.meta.frozenUntilPly = ply + dur;
          }
        }
      }
    } else if (rule.multi === "two_pawns") {
      let count = 0;
      for (let sq = 0; sq < 64 && count < 2; sq++) {
        const p = next.board[sq];
        if (p && p.color === enemy && p.type === PIECES.PAWN) {
          p.meta.frozenUntilPly = ply + dur;
          count++;
        }
      }
    } else {
      const sq = payload.sq;
      if (!getValidCardTargets(state, color, cardId).includes(sq)) {
        throw new Error("Ungültiges Ziel für Frost.");
      }
      next.board[sq].meta.frozenUntilPly = ply + dur;
      logLabel += ` (${sqToAlg(sq)})`;
    }
  } else if (rule.type === "wall") {
    const dur = rule.duration || 2;
    if (rule.multi === "king_ring") {
      const kSq = findKing(next.board, color);
      if (kSq !== -1) {
        const { r, c } = sqToRC(kSq);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const sq = rcToSq(r + dr, c + dc);
            if (sq !== -1 && !next.board[sq] && !isWallAt(next, sq)) {
              next.boardModifiers[sq] = { type: "wall", untilPly: ply + dur };
            }
          }
        }
      }
    } else if (rule.multi === "twin_center") {
      let placed = 0;
      for (const sq of [27, 28, 35, 36, 26, 29, 34, 37]) {
        if (placed >= 2) break;
        if (!next.board[sq] && !isWallAt(next, sq)) {
          next.boardModifiers[sq] = { type: "wall", untilPly: ply + dur };
          placed++;
        }
      }
    } else if (rule.multi === "king_front") {
      const kSq = findKing(next.board, color);
      if (kSq !== -1) {
        const { r, c } = sqToRC(kSq);
        const dir = color === COLORS.WHITE ? -1 : 1;
        for (const dc of [0, -1, 1]) {
          const sq = rcToSq(r + dir, c + dc);
          if (sq !== -1 && !next.board[sq] && !isWallAt(next, sq)) {
            next.boardModifiers[sq] = { type: "wall", untilPly: ply + dur };
            break;
          }
        }
      }
    } else {
      const sq = payload.sq;
      if (!getValidCardTargets(state, color, cardId).includes(sq)) {
        throw new Error("Ungültiges Ziel für Barriere.");
      }
      next.boardModifiers[sq] = { type: "wall", untilPly: ply + dur };
      logLabel += ` (${sqToAlg(sq)})`;
    }
  } else if (rule.type === "boost") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Bewegungs-Bonus.");
    }
    next.board[sq].meta.boostPly = ply;
    next.board[sq].meta.boostType = rule.boostType;
    if (rule.boostType === "knight") {
      next.board[sq].meta.knightBoostPly = ply;
    }
    logLabel += ` (${sqToAlg(sq)})`;
  } else if (rule.type === "pawn_sprint") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Bauernsprint.");
    }
    const { r, c } = sqToRC(sq);
    const dir = color === COLORS.WHITE ? -1 : 1;
    const dest = rcToSq(r + dir * 2, c);
    next.board[dest] = next.board[sq];
    next.board[sq] = null;
    next.enPassant = -1;
    next.halfMoveClock = 0;
    logLabel += ` (${sqToAlg(sq)}→${sqToAlg(dest)})`;
  } else if (rule.type === "swap") {
    const { sq1, sq2 } = payload;
    const valid2 = getValidCardTargets(state, color, cardId, sq1);
    if (!valid2.includes(sq2)) {
      throw new Error("Ungültige Ziele für Positionstausch.");
    }
    const tmp = next.board[sq1];
    next.board[sq1] = next.board[sq2];
    next.board[sq2] = tmp;
    next.enPassant = -1;
    logLabel += ` (${sqToAlg(sq1)}⇄${sqToAlg(sq2)})`;
  } else if (rule.type === "king_evac") {
    const sqs = getKingEvacSquares(next, color);
    if (sqs.length === 0) throw new Error("Kein sicheres Feld.");
    const kSq = findKing(next.board, color);
    const dest = sqs[0];
    next.board[dest] = next.board[kSq];
    next.board[kSq] = null;
    logLabel += ` (${sqToAlg(kSq)}→${sqToAlg(dest)})`;
  } else if (rule.type === "nudge") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    const { r, c } = sqToRC(sq);
    const dr = color === COLORS.WHITE ? rule.dr : -rule.dr;
    const dest =
      rule.dc !== 0
        ? [rcToSq(r + dr, c + rule.dc), rcToSq(r + dr, c - rule.dc)].find(
            (d) => d !== -1 && !next.board[d] && !isWallAt(next, d)
          )
        : rcToSq(r + dr, c);
    next.board[dest] = next.board[sq];
    next.board[sq] = null;
    logLabel += ` (${sqToAlg(sq)}→${sqToAlg(dest)})`;
  } else if (rule.type === "promote_in_place" || rule.type === "convert") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(rule.toType, color, old.meta, old.id);
    if (rule.type === "promote_in_place") {
      if (!next.victoryStats) {
        next.victoryStats = { checksGiven: { w: 0, b: 0 }, promotions: { w: 0, b: 0 } };
      }
      next.victoryStats.promotions[color] += 1;
    }
    next.halfMoveClock = 0;
    logLabel += ` (${sqToAlg(sq)}=${rule.toType.toUpperCase()})`;
  } else if (rule.type === "rook_split") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(PIECES.BISHOP, color, old.meta, old.id);
    const free = findNearestFreeSquare(next.board, next, sq);
    if (free !== -1 && free !== sq) {
      next.board[free] = makePiece(PIECES.PAWN, color);
    }
    logLabel += ` (${sqToAlg(sq)})`;
  } else if (rule.type === "sacrifice_draw") {
    const qSq = next.board.findIndex((p) => p && p.color === color && p.type === PIECES.QUEEN);
    if (qSq === -1) throw new Error("Keine Dame gefunden.");
    const old = next.board[qSq];
    next.board[qSq] = makePiece(PIECES.ROOK, color, old.meta, old.id);
    const extra = dealRandomCards(rule.drawCount || 2, next.tools[color].map((c) => c.id), {
      includeCrazy: false,
      hasClock: next.hasClock !== false,
      opponentHasCards: (next.tools[oppositeColor(color)]?.length ?? 0) > 0,
    });
    for (const id of extra) next.tools[color].push({ id, used: false });
  } else if (rule.type === "demote_enemy") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(PIECES.PAWN, enemy, old.meta, old.id);
    logLabel += ` (${sqToAlg(sq)}=P)`;
  } else if (rule.type === "recall") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Rückruf.");
    }
    const type = getRecallableTypeFromList(state, color, rule.types);
    const idx = next.captured[enemy].indexOf(type);
    if (idx !== -1) next.captured[enemy].splice(idx, 1);
    next.board[sq] = makePiece(type, color);
    next.halfMoveClock = 0;
    logLabel += ` (${type.toUpperCase()}@${sqToAlg(sq)})`;
  } else if (rule.type === "spawn_pawn") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel.");
    }
    next.board[sq] = makePiece(PIECES.PAWN, color);
    next.halfMoveClock = 0;
    logLabel += ` (P@${sqToAlg(sq)})`;
  } else if (rule.type === "tempo") {
    next.extraTurnFor = color;
    next.extraTurnFilter = rule.filterPiece || null;
  } else if (rule.type === "draw") {
    const extra = dealRandomCards(rule.count || 1, next.tools[color].map((c) => c.id), {
      includeCrazy: false,
      hasClock: next.hasClock !== false,
      opponentHasCards: (next.tools[oppositeColor(color)]?.length ?? 0) > 0,
    });
    for (const id of extra) next.tools[color].push({ id, used: false });
    logLabel += ` (+${extra.length})`;
  } else if (rule.type === "refresh_one") {
    const used = next.tools[color].filter((c) => c.used && c.id !== cardId);
    if (used.length > 0) {
      const pick = used[Math.floor(Math.random() * used.length)];
      pick.used = false;
      logLabel += ` (${getCardDef(pick.id)?.name || pick.id})`;
    }
  } else if (rule.type === "sabotage") {
    const oppUnused = next.tools[enemy].filter((c) => !c.used);
    if (oppUnused.length > 0) {
      const victim = oppUnused[Math.floor(Math.random() * oppUnused.length)];
      victim.used = true;
    }
  } else if (rule.type === "card_lock") {
    if (!next.cardLockUntilPly) next.cardLockUntilPly = { w: 0, b: 0 };
    next.cardLockUntilPly[enemy] = ply + (rule.duration || 2);
  } else if (rule.type === "clock_bonus") {
    logLabel += ` (+${rule.seconds || 30}s)`;
  } else if (rule.type === "promote_any_queen") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Sofort-Krönung.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(PIECES.QUEEN, color, old.meta, old.id);
    if (!next.victoryStats) {
      next.victoryStats = { checksGiven: { w: 0, b: 0 }, promotions: { w: 0, b: 0 } };
    }
    next.victoryStats.promotions[color] += 1;
    next.halfMoveClock = 0;
    logLabel += ` (${sqToAlg(sq)}=Q)`;
  } else if (rule.type === "spawn_queen") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Zwillings-Dame.");
    }
    next.board[sq] = makePiece(PIECES.QUEEN, color);
    next.halfMoveClock = 0;
    logLabel += ` (Q@${sqToAlg(sq)})`;
  } else if (rule.type === "destroy_enemy") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Meteoriteneinschlag.");
    }
    const target = next.board[sq];
    if (target) next.captured[color].push(target.type);
    next.board[sq] = null;
    next.halfMoveClock = 0;
    logLabel += ` (✕${sqToAlg(sq)})`;
  } else if (rule.type === "steal_piece") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Thronraub.");
    }
    const target = next.board[sq];
    next.board[sq] = makePiece(target.type, color, {}, target.id);
    logLabel += ` (${sqToAlg(sq)})`;
  } else if (rule.type === "boost_all_knight") {
    for (let sq = 0; sq < 64; sq++) {
      const p = next.board[sq];
      if (p && p.color === color && p.type !== PIECES.KING) {
        p.meta.boostPly = ply;
        p.meta.boostType = "knight";
        p.meta.knightBoostPly = ply;
      }
    }
  } else if (rule.type === "overdrive_draw") {
    const extra = dealRandomCards(rule.count || 3, next.tools[color].map((c) => c.id), {
      includeCrazy: false,
      hasClock: next.hasClock !== false,
      opponentHasCards: (next.tools[oppositeColor(color)]?.length ?? 0) > 0,
    });
    for (const id of extra) next.tools[color].push({ id, used: false });
    next.cardUsedThisTurn = false;
    logLabel += ` (+${extra.length} & frei)`;
  } else if (rule.type === "secret_eclipse") {
    const dur = rule.duration || 4;
    let f = 0;
    let sh = 0;
    for (let sq = 0; sq < 64 && f < 2; sq++) {
      const p = next.board[sq];
      if (p && p.color === enemy && p.type !== PIECES.KING) {
        p.meta.frozenUntilPly = ply + dur;
        f++;
      }
    }
    for (let sq = 63; sq >= 0 && sh < 2; sq--) {
      const p = next.board[sq];
      if (p && p.color === color && p.type !== PIECES.KING) {
        p.meta.shieldUntilPly = ply + dur;
        sh++;
      }
    }
  } else if (rule.type === "secret_phantom") {
    let bestSq = -1;
    let bestVal = -1;
    for (let sq = 0; sq < 64; sq++) {
      const p = next.board[sq];
      if (p && p.color === color && p.type !== PIECES.KING) {
        const v = PIECE_VALUES[p.type] || 0;
        if (v > bestVal) { bestVal = v; bestSq = sq; }
      }
    }
    if (bestSq !== -1) {
      next.board[bestSq].meta.boostPly = ply;
      next.board[bestSq].meta.boostType = "phantom";
      logLabel += ` (${sqToAlg(bestSq)})`;
    }
  } else if (rule.type === "secret_time_warp") {
    next.extraTurnFor = color;
    next.extraTurnFilter = null;
    const extra = dealRandomCards(1, next.tools[color].map((c) => c.id), {
      includeCrazy: false,
      hasClock: next.hasClock !== false,
      opponentHasCards: (next.tools[oppositeColor(color)]?.length ?? 0) > 0,
    });
    for (const id of extra) next.tools[color].push({ id, used: false });
  } else if (rule.type === "secret_golden_pawn") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Goldener Bauer.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(PIECES.QUEEN, color, { ...old.meta, shieldUntilPly: ply + 2 }, old.id);
    if (!next.victoryStats) {
      next.victoryStats = { checksGiven: { w: 0, b: 0 }, promotions: { w: 0, b: 0 } };
    }
    next.victoryStats.promotions[color] += 1;
    next.halfMoveClock = 0;
    logLabel += ` (${sqToAlg(sq)}=Q+🛡)`;
  } else if (rule.type === "secret_mirror_all") {
    const movers = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = next.board[sq];
      if (p && p.type !== PIECES.KING) movers.push({ sq, p });
    }
    const nextBoard = next.board.slice();
    for (const { sq } of movers) nextBoard[sq] = null;
    for (const { sq, p } of movers) {
      const r = sq >> 3;
      const c = sq & 7;
      const target = (r << 3) | (7 - c);
      if (!nextBoard[target] && !isWallAt(next, target)) {
        nextBoard[target] = p;
      } else {
        const free = findNearestFreeSquare(nextBoard, next, target);
        nextBoard[free !== -1 ? free : sq] = p;
      }
    }
    const kSq = findKing(nextBoard, color);
    if (kSq === -1 || !isSquareAttacked(nextBoard, kSq, enemy, next)) {
      next.board = nextBoard;
      next.enPassant = -1;
    }
  } else if (rule.type === "secret_midas") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Midas-Berührung.");
    }
    const old = next.board[sq];
    next.board[sq] = makePiece(PIECES.PAWN, enemy, {}, old.id);
    logLabel += ` (${sqToAlg(sq)}=P)`;
  } else if (rule.type === "secret_clone") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Schattenklon.");
    }
    const old = next.board[sq];
    const free = findNearestFreeSquare(next.board, next, sq);
    if (free !== -1) {
      next.board[free] = makePiece(old.type, color);
      logLabel += ` (${old.type.toUpperCase()}@${sqToAlg(free)})`;
    }
  } else if (rule.type === "secret_void_wall") {
    const dur = rule.duration || 2;
    let placed = 0;
    for (const sq of [27, 28, 35, 36, 26, 29, 34, 37, 25, 30, 33, 38]) {
      if (placed >= 4) break;
      if (!next.board[sq] && !isWallAt(next, sq)) {
        next.boardModifiers[sq] = { type: "wall", untilPly: ply + dur };
        placed++;
      }
    }
    logLabel += ` (${placed} Felder)`;
  } else if (rule.type === "secret_hyper_castle") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Blitz-Rochade.");
    }
    const kSq = findKing(next.board, color);
    const tmp = next.board[kSq];
    next.board[kSq] = next.board[sq];
    next.board[sq] = tmp;
    logLabel += ` (${sqToAlg(kSq)}⇄${sqToAlg(sq)})`;
  } else if (rule.type === "secret_jackpot") {
    const normals = dealRandomCards(2, next.tools[color].map((c) => c.id), {
      includeCrazy: false,
      hasClock: next.hasClock !== false,
      opponentHasCards: (next.tools[oppositeColor(color)]?.length ?? 0) > 0,
    });
    const crazies = dealRandomCards(1, [...next.tools[color].map((c) => c.id), ...normals], { onlyCategory: "Crazy" });
    for (const id of [...normals, ...crazies]) {
      next.tools[color].push({ id, used: false });
    }
    next.cardUsedThisTurn = false;
    logLabel += ` (+${normals.length + crazies.length} & frei)`;
  } else if (rule.type === "waddles") {
    const sq = payload.sq;
    if (!getValidCardTargets(state, color, cardId).includes(sq)) {
      throw new Error("Ungültiges Ziel für Waddles der Pinguin.");
    }
    const target = next.board[sq];
    const dur = rule.duration || 2;
    target.meta.frozenUntilPly = ply + dur;
    // Try sliding 1 square backward or sideways onto a free, safe square
    const { r, c } = sqToRC(sq);
    const backDir = color === COLORS.WHITE ? -1 : 1;
    const candidates = [
      rcToSq(r + backDir, c),
      rcToSq(r, c - 1),
      rcToSq(r, c + 1),
    ];
    let dest = sq;
    for (const cand of candidates) {
      if (cand === -1 || next.board[cand] || isWallAt(next, cand)) continue;
      if (target.type === PIECES.PAWN && ((cand >> 3) === 0 || (cand >> 3) === 7)) continue;
      const leaves = wouldLeaveKingInCheck(next, color, (b) => {
        b[cand] = b[sq];
        b[sq] = null;
      });
      if (!leaves) {
        next.board[cand] = target;
        next.board[sq] = null;
        dest = cand;
        break;
      }
    }
    logLabel += dest !== sq ? ` (${sqToAlg(sq)}→${sqToAlg(dest)} ❄)` : ` (${sqToAlg(sq)} ❄)`;
  } else if (rule.type === "coin_flip") {
    const isHeads =
      payload.coinResult && typeof payload.coinResult.heads === "boolean"
        ? payload.coinResult.heads
        : Math.random() < 0.5;
    const recipient = isHeads ? color : enemy;
    const drawCount = isHeads ? 2 : 1;
    const drawn =
      payload.coinResult && Array.isArray(payload.coinResult.drawn)
        ? payload.coinResult.drawn
        : dealRandomCards(drawCount, next.tools[recipient].map((c) => c.id), {
            includeCrazy: false,
            hasClock: next.hasClock !== false,
            opponentHasCards: (next.tools[oppositeColor(recipient)]?.length ?? 0) > 0,
          });
    for (const id of drawn) {
      next.tools[recipient].push({ id, used: false });
    }
    next._lastCoinResult = { heads: isHeads, drawn };
    logLabel += isHeads ? ` (Kopf: +${drawn.length})` : ` (Zahl: Gegner +${drawn.length})`;
  } else if (rule.type === "french_revolution") {
    let dethroned = 0;
    const dethronedSqs = new Set();
    for (let sq = 0; sq < 64; sq++) {
      const p = next.board[sq];
      if (!p || p.type !== PIECES.QUEEN) continue;
      if (p.meta?.shieldUntilPly > ply) continue;
      const r = sq >> 3;
      const newType = r === 0 || r === 7 ? PIECES.KNIGHT : PIECES.PAWN;
      const leaves = wouldLeaveKingInCheck(next, color, (b) => {
        b[sq] = makePiece(newType, p.color, p.meta, p.id);
      });
      if (!leaves) {
        next.board[sq] = makePiece(newType, p.color, p.meta, p.id);
        dethronedSqs.add(sq);
        dethroned++;
      }
    }
    let advanced = 0;
    const dir = color === COLORS.WHITE ? -1 : 1;
    const rowStart = color === COLORS.WHITE ? 1 : 6;
    const rowEnd = color === COLORS.WHITE ? 7 : 0;
    const rowStep = color === COLORS.WHITE ? 1 : -1;
    for (let r = rowStart; r !== rowEnd; r += rowStep) {
      for (let c = 0; c < 8; c++) {
        const sq = (r << 3) | c;
        if (dethronedSqs.has(sq)) continue;
        const p = next.board[sq];
        if (!p || p.color !== color || p.type !== PIECES.PAWN) continue;
        if (p.meta?.frozenUntilPly > ply) continue;
        const destR = r + dir;
        const dest = rcToSq(destR, c);
        if (dest === -1 || next.board[dest] || isWallAt(next, dest)) continue;
        const nextType = destR === 0 || destR === 7 ? PIECES.ROOK : PIECES.PAWN;
        const leaves = wouldLeaveKingInCheck(next, color, (b) => {
          b[dest] = makePiece(nextType, color, p.meta, p.id);
          b[sq] = null;
        });
        if (!leaves) {
          next.board[dest] = makePiece(nextType, color, p.meta, p.id);
          next.board[sq] = null;
          advanced++;
        }
      }
    }
    logLabel += ` (${dethroned} Damen gestürzt, ${advanced} Bauern vor)`;
  }

  if (endsTurn) {
    if (color === COLORS.BLACK) next.fullMoveNumber += 1;
    next.ply = ply + 1;
    next.turn = enemy;
    next.cardUsedThisTurn = false;
    next.extraTurnFor = null;
    next.extraTurnFilter = null;
    for (const k of Object.keys(next.boardModifiers)) {
      const mod = next.boardModifiers[k];
      if (mod && mod.untilPly !== undefined && mod.untilPly <= next.ply) {
        delete next.boardModifiers[k];
      }
    }
    for (let i = 0; i < 64; i++) {
      const p = next.board[i];
      if (!p || !p.meta) continue;
      if (p.meta.shieldUntilPly !== undefined && p.meta.shieldUntilPly <= next.ply) {
        delete p.meta.shieldUntilPly;
      }
      if (p.meta.frozenUntilPly !== undefined && p.meta.frozenUntilPly <= next.ply) {
        delete p.meta.frozenUntilPly;
      }
      if (p.meta.knightBoostPly !== undefined && p.meta.knightBoostPly < next.ply) {
        delete p.meta.knightBoostPly;
      }
      if (p.meta.boostPly !== undefined && p.meta.boostPly < next.ply) {
        delete p.meta.boostPly;
        delete p.meta.boostType;
      }
    }
    const key = getPositionKey(next);
    next.positionCounts[key] = (next.positionCounts[key] || 0) + 1;
  }

  const st = evaluateGameStatus(next, toolRegistry);
  next.status = st.status;
  next.winner = st.winner;

  const moveRecord = {
    from: -1,
    to: -1,
    color,
    isCard: true,
    cardId,
    san: logLabel,
    uci: `CARD:${cardId}`,
  };
  if (next._lastMutations) {
    moveRecord.mutations = next._lastMutations;
    delete next._lastMutations;
  }
  if (next._lastCoinResult) {
    moveRecord.coinResult = next._lastCoinResult;
    delete next._lastCoinResult;
  }
  next.lastMove = moveRecord;
  next.moves.push(moveRecord);

  return next;
}

function getBoostOffsets(boostType, color) {
  const fwd = color === COLORS.WHITE ? -1 : 1;
  if (boostType === "knight") return { offsets: KNIGHT_OFFSETS, emptyOnly: false };
  if (boostType === "camel") return { offsets: CAMEL_OFFSETS, emptyOnly: false };
  if (boostType === "phantom") {
    return { offsets: [...KNIGHT_OFFSETS, ...CAMEL_OFFSETS], emptyOnly: false };
  }
  if (boostType === "diag1") return { offsets: DIAG1_OFFSETS, emptyOnly: false };
  if (boostType === "diag_jump2") return { offsets: DIAG2_OFFSETS, emptyOnly: false };
  if (boostType === "ortho1") return { offsets: ORTHO1_OFFSETS, emptyOnly: false };
  if (boostType === "pawn_side") return { offsets: [[0, -1], [0, 1]], emptyOnly: true };
  if (boostType === "pawn_back") return { offsets: [[-fwd, 0]], emptyOnly: true };
  if (boostType === "ghost_pawn") return { offsets: [[fwd, -1], [fwd, 1]], emptyOnly: true };
  if (boostType === "pawn_omni") {
    return { offsets: [...ORTHO1_OFFSETS, ...DIAG1_OFFSETS], emptyOnly: true };
  }
  if (boostType === "king_march") {
    return { offsets: [[-2, 0], [2, 0], [0, -2], [0, 2]], emptyOnly: true };
  }
  return null;
}

export function registerCardHooks(toolRegistry) {
  if (!toolRegistry) return;
  toolRegistry.registerTool({
    id: "chess2-cards",
    name: "Chess 2 Karten-System (100 Karten)",
    modifyLegalMoves(state, moves) {
      const ply = state.ply || 0;
      const color = state.turn;
      const enemy = oppositeColor(color);

      // 1. Filter frozen moving pieces & shielded capture targets
      let filtered = moves.filter((m) => {
        const mover = state.board[m.from];
        if (mover && mover.meta?.frozenUntilPly > ply) return false;
        const target = state.board[m.to];
        if (target && target.color === enemy && target.meta?.shieldUntilPly > ply) {
          return false;
        }
        return true;
      });

      // 2. Add boost moves
      const extra = [];
      for (let sq = 0; sq < 64; sq++) {
        const p = state.board[sq];
        if (!p || p.color !== color) continue;
        if (p.meta?.frozenUntilPly > ply) continue;

        const boostType =
          p.meta?.boostPly === ply
            ? p.meta.boostType
            : p.meta?.knightBoostPly === ply
            ? "knight"
            : null;
        if (!boostType) continue;

        const spec = getBoostOffsets(boostType, color);
        if (!spec) continue;
        const { r, c } = sqToRC(sq);

        for (const [dr, dc] of spec.offsets) {
          const to = rcToSq(r + dr, c + dc);
          if (to === -1 || isWallAt(state, to)) continue;
          const target = state.board[to];
          if (spec.emptyOnly && target) continue;
          if (target && target.color === color) continue;
          if (target && target.meta?.shieldUntilPly > ply) continue;
          if (p.type === PIECES.PAWN && ((to >> 3) === 0 || (to >> 3) === 7)) continue;
          if (filtered.some((m) => m.from === sq && m.to === to)) continue;

          const candidate = {
            from: sq,
            to,
            piece: p.type,
            color,
            ...(target ? { captured: target.type } : {}),
            boostMove: true,
          };
          if (!leavesKingInCheck(state.board, candidate, color, state)) {
            extra.push(candidate);
          }
        }
      }

      if (extra.length > 0) {
        filtered = filtered.concat(extra);
      }
      return filtered;
    },
  });
}
