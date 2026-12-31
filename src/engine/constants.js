export const COLORS = Object.freeze({
  WHITE: "w",
  BLACK: "b",
});

export const PIECES = Object.freeze({
  PAWN: "p",
  KNIGHT: "n",
  BISHOP: "b",
  ROOK: "r",
  QUEEN: "q",
  KING: "k",
});

export const PROMOTION_PIECES = Object.freeze([
  PIECES.QUEEN,
  PIECES.ROOK,
  PIECES.BISHOP,
  PIECES.KNIGHT,
]);

export const PIECE_VALUES = Object.freeze({
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
});

export const PIECE_NAMES_DE = Object.freeze({
  p: "Bauer",
  n: "Springer",
  b: "Läufer",
  r: "Turm",
  q: "Dame",
  k: "König",
});

export const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
export const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

export const INITIAL_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export function oppositeColor(color) {
  return color === COLORS.WHITE ? COLORS.BLACK : COLORS.WHITE;
}

/**
 * Square index 0..63 where 0 = a8 (top-left), 7 = h8, 56 = a1, 63 = h1.
 */
export function sqToRC(sq) {
  return { r: sq >> 3, c: sq & 7 };
}

export function rcToSq(r, c) {
  if (r < 0 || r > 7 || c < 0 || c > 7) return -1;
  return (r << 3) | c;
}

export function sqToAlg(sq) {
  if (sq < 0 || sq > 63) return "-";
  return FILES[sq & 7] + RANKS[sq >> 3];
}

export function algToSq(alg) {
  if (!alg || alg === "-" || alg.length !== 2) return -1;
  const c = FILES.indexOf(alg[0]);
  const r = RANKS.indexOf(alg[1]);
  if (c === -1 || r === -1) return -1;
  return (r << 3) | c;
}

export function isLightSquare(sq) {
  const r = sq >> 3;
  const c = sq & 7;
  return (r + c) % 2 === 0;
}
