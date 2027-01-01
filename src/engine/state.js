import {
  COLORS,
  INITIAL_FEN,
  algToSq,
  sqToAlg,
} from "./constants.js";

let nextPieceId = 1;

export function makePiece(type, color, meta = {}, id = null) {
  return {
    type,
    color,
    id: id !== null ? id : nextPieceId++,
    meta: { ...meta },
  };
}

export function cloneBoard(board) {
  return board.map((p) =>
    p ? { type: p.type, color: p.color, id: p.id, meta: { ...p.meta } } : null
  );
}

export function cloneCastling(castling) {
  return {
    wK: Boolean(castling.wK),
    wQ: Boolean(castling.wQ),
    bK: Boolean(castling.bK),
    bQ: Boolean(castling.bQ),
  };
}

export function cloneTools(tools) {
  return {
    w: tools && Array.isArray(tools.w) ? tools.w.map((t) => ({ ...t })) : [],
    b: tools && Array.isArray(tools.b) ? tools.b.map((t) => ({ ...t })) : [],
  };
}

export function cloneBoardModifiers(modifiers) {
  if (!modifiers) return {};
  const copy = {};
  for (const key of Object.keys(modifiers)) {
    copy[key] = { ...modifiers[key] };
  }
  return copy;
}

function cloneVictoryCards(vc) {
  return {
    w: vc && Array.isArray(vc.w) ? vc.w.slice() : [],
    b: vc && Array.isArray(vc.b) ? vc.b.slice() : [],
  };
}

function cloneVictoryStats(vs) {
  return {
    checksGiven: {
      w: vs?.checksGiven?.w || 0,
      b: vs?.checksGiven?.b || 0,
    },
    promotions: {
      w: vs?.promotions?.w || 0,
      b: vs?.promotions?.b || 0,
    },
  };
}

export function createSnapshot(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: cloneCastling(state.castling),
    enPassant: state.enPassant,
    halfMoveClock: state.halfMoveClock,
    fullMoveNumber: state.fullMoveNumber,
    ply: state.ply || 0,
    cardUsedThisTurn: Boolean(state.cardUsedThisTurn),
    extraTurnFor: state.extraTurnFor || null,
    extraTurnFilter: state.extraTurnFilter || null,
    cardLockUntilPly: state.cardLockUntilPly
      ? { w: state.cardLockUntilPly.w || 0, b: state.cardLockUntilPly.b || 0 }
      : { w: 0, b: 0 },
    victoryCards: cloneVictoryCards(state.victoryCards),
    victoryStats: cloneVictoryStats(state.victoryStats),
    status: state.status,
    winner: state.winner,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    captured: {
      w: state.captured.w.slice(),
      b: state.captured.b.slice(),
    },
    positionCounts: { ...state.positionCounts },
    tools: cloneTools(state.tools),
    boardModifiers: cloneBoardModifiers(state.boardModifiers),
    hasClock: state.hasClock !== false,
  };
}

export function cloneState(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: cloneCastling(state.castling),
    enPassant: state.enPassant,
    halfMoveClock: state.halfMoveClock,
    fullMoveNumber: state.fullMoveNumber,
    ply: state.ply || 0,
    cardUsedThisTurn: Boolean(state.cardUsedThisTurn),
    extraTurnFor: state.extraTurnFor || null,
    extraTurnFilter: state.extraTurnFilter || null,
    cardLockUntilPly: state.cardLockUntilPly
      ? { w: state.cardLockUntilPly.w || 0, b: state.cardLockUntilPly.b || 0 }
      : { w: 0, b: 0 },
    victoryCards: cloneVictoryCards(state.victoryCards),
    victoryStats: cloneVictoryStats(state.victoryStats),
    status: state.status,
    winner: state.winner,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    captured: {
      w: state.captured.w.slice(),
      b: state.captured.b.slice(),
    },
    history: state.history.slice(),
    moves: state.moves.slice(),
    positionCounts: { ...state.positionCounts },
    tools: cloneTools(state.tools),
    boardModifiers: cloneBoardModifiers(state.boardModifiers),
    hasClock: state.hasClock !== false,
  };
}

export function getCastlingString(castling) {
  let s = "";
  if (castling.wK) s += "K";
  if (castling.wQ) s += "Q";
  if (castling.bK) s += "k";
  if (castling.bQ) s += "q";
  return s || "-";
}

/**
 * Generates the FEN placement + side + castling + en-passant string
 * used as key for threefold repetition detection.
 */
export function getPositionKey(state) {
  let placement = "";
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = state.board[(r << 3) | c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          placement += empty;
          empty = 0;
        }
        placement += p.color === COLORS.WHITE ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) placement += empty;
    if (r < 7) placement += "/";
  }
  const ep = state.enPassant >= 0 ? sqToAlg(state.enPassant) : "-";
  return `${placement} ${state.turn} ${getCastlingString(state.castling)} ${ep}`;
}

// FEN cannot describe temporary effects. Equal durations must compare equal
// even when the positions arose on different plies.
export function getRepetitionKey(state) {
  const effects = [];
  const ply = state.ply;
  for (const [sq, mod] of Object.entries(state.boardModifiers)) {
    if (mod.untilPly > ply) effects.push([sq, mod.type, mod.untilPly - ply]);
  }
  state.board.forEach((piece, sq) => {
    const meta = piece?.meta;
    if (!meta) return;
    if (meta.shieldUntilPly > ply) effects.push([sq, "shield", meta.shieldUntilPly - ply]);
    if (meta.frozenUntilPly > ply) effects.push([sq, "ice", meta.frozenUntilPly - ply]);
    if (meta.boostPly === ply) effects.push([sq, "boost", meta.boostType]);
  });
  for (const color of ["w", "b"]) {
    const lock = state.cardLockUntilPly[color];
    if (lock > ply) effects.push([color, "lock", lock - ply]);
    for (const card of state.tools[color]) effects.push([color, card.id, card.used]);
  }
  if (state.cardUsedThisTurn) effects.push("used");
  if (state.extraTurnFor) effects.push([state.extraTurnFor, state.extraTurnFilter]);
  const fen = getPositionKey(state);
  return effects.length ? fen + "|" + JSON.stringify(effects) : fen;
}

export function toFEN(state) {
  return `${getPositionKey(state)} ${state.halfMoveClock} ${state.fullMoveNumber}`;
}

export function loadFEN(fen) {
  if (typeof fen !== "string") {
    throw new Error("FEN muss ein String sein.");
  }
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) {
    throw new Error("Ungültige FEN: zu wenige Felder.");
  }

  const [placement, turnStr, castlingStr, epStr, halfStr = "0", fullStr = "1"] =
    parts;

  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    throw new Error("Ungültige FEN: 8 Reihen erwartet.");
  }

  const board = new Array(64).fill(null);
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of ranks[r]) {
      if (ch >= "1" && ch <= "8") {
        c += Number(ch);
      } else {
        const lower = ch.toLowerCase();
        if (!"pnbrqk".includes(lower)) {
          throw new Error(`Ungültiges Figurenzeichen in FEN: '${ch}'`);
        }
        if (c > 7) {
          throw new Error("Ungültige FEN: Reihe zu lang.");
        }
        const color = ch === ch.toUpperCase() ? COLORS.WHITE : COLORS.BLACK;
        board[(r << 3) | c] = makePiece(lower, color);
        c++;
      }
    }
    if (c !== 8) {
      throw new Error(`Ungültige FEN: Reihe ${8 - r} hat ${c} Felder.`);
    }
  }

  const turn =
    turnStr === COLORS.WHITE || turnStr === COLORS.BLACK ? turnStr : null;
  if (!turn) {
    throw new Error("Ungültige FEN: Zugrecht muss 'w' oder 'b' sein.");
  }

  const castling = {
    wK: castlingStr.includes("K"),
    wQ: castlingStr.includes("Q"),
    bK: castlingStr.includes("k"),
    bQ: castlingStr.includes("q"),
  };

  const enPassant = epStr === "-" ? -1 : algToSq(epStr);
  if (epStr !== "-" && enPassant === -1) {
    throw new Error(`Ungültiges En-Passant-Feld: '${epStr}'`);
  }

  const halfMoveClock = Number.parseInt(halfStr, 10);
  const fullMoveNumber = Number.parseInt(fullStr, 10);

  const state = {
    board,
    turn,
    castling,
    enPassant,
    halfMoveClock: Number.isNaN(halfMoveClock) ? 0 : Math.max(0, halfMoveClock),
    fullMoveNumber: Number.isNaN(fullMoveNumber)
      ? 1
      : Math.max(1, fullMoveNumber),
    ply: 0,
    cardUsedThisTurn: false,
    extraTurnFor: null,
    extraTurnFilter: null,
    cardLockUntilPly: { w: 0, b: 0 },
    victoryCards: { w: [], b: [] },
    victoryStats: {
      checksGiven: { w: 0, b: 0 },
      promotions: { w: 0, b: 0 },
    },
    status: "playing",
    winner: null,
    lastMove: null,
    captured: { w: [], b: [] },
    history: [],
    moves: [],
    positionCounts: {},
    tools: { w: [], b: [] },
    boardModifiers: {},
  };

  const key = getPositionKey(state);
  state.positionCounts[key] = 1;
  return state;
}

export function createInitialState(fen = INITIAL_FEN) {
  return loadFEN(fen);
}
