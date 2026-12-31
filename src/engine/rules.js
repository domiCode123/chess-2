import {
  COLORS,
  PIECES,
  PROMOTION_PIECES,
  FILES,
  RANKS,
  oppositeColor,
  sqToRC,
  rcToSq,
  sqToAlg,
  isLightSquare,
} from "./constants.js";
import {
  cloneState,
  createSnapshot,
  getPositionKey,
  makePiece,
} from "./state.js";

const KNIGHT_OFFSETS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const KING_OFFSETS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const BISHOP_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const ROOK_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS];

export function isWallAt(state, sq) {
  if (!state || !state.boardModifiers) return false;
  const mod = state.boardModifiers[sq];
  return Boolean(mod && mod.type === "wall" && mod.untilPly > (state.ply || 0));
}

export function findKing(board, color) {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === PIECES.KING) return i;
  }
  return -1;
}

export function isSquareAttacked(board, sq, byColor, state = null) {
  const { r, c } = sqToRC(sq);

  // Pawn attacks: a white pawn attacking (r, c) sits at (r+1, c±1)
  const pawnRow = byColor === COLORS.WHITE ? r + 1 : r - 1;
  if (pawnRow >= 0 && pawnRow <= 7) {
    for (const dc of [-1, 1]) {
      const pc = c + dc;
      if (pc >= 0 && pc <= 7) {
        const p = board[(pawnRow << 3) | pc];
        if (p && p.color === byColor && p.type === PIECES.PAWN) return true;
      }
    }
  }

  // Knight attacks
  for (const [dr, dc] of KNIGHT_OFFSETS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
      const p = board[(nr << 3) | nc];
      if (p && p.color === byColor && p.type === PIECES.KNIGHT) return true;
    }
  }

  // King attacks
  for (const [dr, dc] of KING_OFFSETS) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
      const p = board[(nr << 3) | nc];
      if (p && p.color === byColor && p.type === PIECES.KING) return true;
    }
  }

  // Diagonal sliders (bishop / queen)
  for (const [dr, dc] of BISHOP_DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
      const idx = (nr << 3) | nc;
      if (state && isWallAt(state, idx)) break;
      const p = board[idx];
      if (p) {
        if (
          p.color === byColor &&
          (p.type === PIECES.BISHOP || p.type === PIECES.QUEEN)
        ) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Orthogonal sliders (rook / queen)
  for (const [dr, dc] of ROOK_DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
      const idx = (nr << 3) | nc;
      if (state && isWallAt(state, idx)) break;
      const p = board[idx];
      if (p) {
        if (
          p.color === byColor &&
          (p.type === PIECES.ROOK || p.type === PIECES.QUEEN)
        ) {
          return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isInCheck(state, color = state.turn) {
  const kingSq = findKing(state.board, color);
  if (kingSq === -1) return false;
  return isSquareAttacked(state.board, kingSq, oppositeColor(color), state);
}

function generatePseudoMoves(state, color) {
  const { board, castling, enPassant } = state;
  const enemy = oppositeColor(color);
  const moves = [];

  for (let sq = 0; sq < 64; sq++) {
    const piece = board[sq];
    if (!piece || piece.color !== color) continue;

    const { r, c } = sqToRC(sq);

    if (piece.type === PIECES.PAWN) {
      const dir = color === COLORS.WHITE ? -1 : 1;
      const startRow = color === COLORS.WHITE ? 6 : 1;
      const promoRow = color === COLORS.WHITE ? 0 : 7;

      // Single push
      const oneR = r + dir;
      const oneSq = rcToSq(oneR, c);
      if (oneSq !== -1 && !board[oneSq] && !isWallAt(state, oneSq)) {
        if (oneR === promoRow) {
          for (const promo of PROMOTION_PIECES) {
            moves.push({
              from: sq,
              to: oneSq,
              piece: piece.type,
              color,
              promotion: promo,
            });
          }
        } else {
          moves.push({ from: sq, to: oneSq, piece: piece.type, color });

          // Double push
          if (r === startRow) {
            const twoSq = rcToSq(r + dir * 2, c);
            if (twoSq !== -1 && !board[twoSq] && !isWallAt(state, twoSq)) {
              moves.push({
                from: sq,
                to: twoSq,
                piece: piece.type,
                color,
                doublePush: true,
              });
            }
          }
        }
      }

      // Captures & en passant
      for (const dc of [-1, 1]) {
        const capSq = rcToSq(oneR, c + dc);
        if (capSq === -1) continue;
        const target = board[capSq];
        if (target && target.color === enemy) {
          if (oneR === promoRow) {
            for (const promo of PROMOTION_PIECES) {
              moves.push({
                from: sq,
                to: capSq,
                piece: piece.type,
                color,
                captured: target.type,
                promotion: promo,
              });
            }
          } else {
            moves.push({
              from: sq,
              to: capSq,
              piece: piece.type,
              color,
              captured: target.type,
            });
          }
        } else if (capSq === enPassant) {
          moves.push({
            from: sq,
            to: capSq,
            piece: piece.type,
            color,
            captured: PIECES.PAWN,
            enPassant: true,
            enPassantCaptureSq: rcToSq(r, c + dc),
          });
        }
      }
    } else if (piece.type === PIECES.KNIGHT) {
      for (const [dr, dc] of KNIGHT_OFFSETS) {
        const to = rcToSq(r + dr, c + dc);
        if (to === -1 || isWallAt(state, to)) continue;
        const target = board[to];
        if (!target || target.color === enemy) {
          moves.push({
            from: sq,
            to,
            piece: piece.type,
            color,
            ...(target ? { captured: target.type } : {}),
          });
        }
      }
    } else if (
      piece.type === PIECES.BISHOP ||
      piece.type === PIECES.ROOK ||
      piece.type === PIECES.QUEEN
    ) {
      const dirs =
        piece.type === PIECES.BISHOP
          ? BISHOP_DIRS
          : piece.type === PIECES.ROOK
          ? ROOK_DIRS
          : QUEEN_DIRS;
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr <= 7 && nc >= 0 && nc <= 7) {
          const to = (nr << 3) | nc;
          if (isWallAt(state, to)) break;
          const target = board[to];
          if (!target) {
            moves.push({ from: sq, to, piece: piece.type, color });
          } else {
            if (target.color === enemy) {
              moves.push({
                from: sq,
                to,
                piece: piece.type,
                color,
                captured: target.type,
              });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (piece.type === PIECES.KING) {
      for (const [dr, dc] of KING_OFFSETS) {
        const to = rcToSq(r + dr, c + dc);
        if (to === -1 || isWallAt(state, to)) continue;
        const target = board[to];
        if (!target || target.color === enemy) {
          moves.push({
            from: sq,
            to,
            piece: piece.type,
            color,
            ...(target ? { captured: target.type } : {}),
          });
        }
      }

      // Castling
      if (color === COLORS.WHITE && sq === 60) {
        const inCheckNow = isSquareAttacked(board, 60, COLORS.BLACK);
        if (!inCheckNow) {
          if (
            castling.wK &&
            !board[61] &&
            !board[62] &&
            board[63] &&
            board[63].type === PIECES.ROOK &&
            board[63].color === COLORS.WHITE &&
            !isSquareAttacked(board, 61, COLORS.BLACK) &&
            !isSquareAttacked(board, 62, COLORS.BLACK)
          ) {
            moves.push({
              from: 60,
              to: 62,
              piece: PIECES.KING,
              color,
              castle: "K",
            });
          }
          if (
            castling.wQ &&
            !board[59] &&
            !board[58] &&
            !board[57] &&
            board[56] &&
            board[56].type === PIECES.ROOK &&
            board[56].color === COLORS.WHITE &&
            !isSquareAttacked(board, 59, COLORS.BLACK) &&
            !isSquareAttacked(board, 58, COLORS.BLACK)
          ) {
            moves.push({
              from: 60,
              to: 58,
              piece: PIECES.KING,
              color,
              castle: "Q",
            });
          }
        }
      } else if (color === COLORS.BLACK && sq === 4) {
        const inCheckNow = isSquareAttacked(board, 4, COLORS.WHITE);
        if (!inCheckNow) {
          if (
            castling.bK &&
            !board[5] &&
            !board[6] &&
            board[7] &&
            board[7].type === PIECES.ROOK &&
            board[7].color === COLORS.BLACK &&
            !isSquareAttacked(board, 5, COLORS.WHITE) &&
            !isSquareAttacked(board, 6, COLORS.WHITE)
          ) {
            moves.push({
              from: 4,
              to: 6,
              piece: PIECES.KING,
              color,
              castle: "k",
            });
          }
          if (
            castling.bQ &&
            !board[3] &&
            !board[2] &&
            !board[1] &&
            board[0] &&
            board[0].type === PIECES.ROOK &&
            board[0].color === COLORS.BLACK &&
            !isSquareAttacked(board, 3, COLORS.WHITE) &&
            !isSquareAttacked(board, 2, COLORS.WHITE)
          ) {
            moves.push({
              from: 4,
              to: 2,
              piece: PIECES.KING,
              color,
              castle: "q",
            });
          }
        }
      }
    }
  }

  return moves;
}

export function leavesKingInCheck(board, move, color, state = null) {
  const moving = board[move.from];
  const target = board[move.to];
  let epCaptured = null;

  // Apply move in-place
  board[move.from] = null;
  if (move.enPassant) {
    epCaptured = board[move.enPassantCaptureSq];
    board[move.enPassantCaptureSq] = null;
  }
  board[move.to] = move.promotion
    ? { type: move.promotion, color, id: moving.id, meta: moving.meta }
    : moving;

  const kingSq = move.piece === PIECES.KING ? move.to : findKing(board, color);
  const attacked =
    kingSq === -1
      ? false
      : isSquareAttacked(board, kingSq, oppositeColor(color), state);

  // Revert in-place
  board[move.from] = moving;
  board[move.to] = target;
  if (move.enPassant) {
    board[move.enPassantCaptureSq] = epCaptured;
  }

  return attacked;
}

export function generateLegalMoves(state, toolRegistry = null) {
  const color = state.turn;
  const pseudo = generatePseudoMoves(state, color);
  let legal = pseudo.filter((m) => !leavesKingInCheck(state.board, m, color, state));

  if (toolRegistry && typeof toolRegistry.modifyLegalMoves === "function") {
    legal = toolRegistry.modifyLegalMoves(state, legal);
  }
  return legal;
}

export function isInsufficientMaterial(board) {
  const pieces = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p && p.type !== PIECES.KING) {
      pieces.push({ type: p.type, color: p.color, sq });
    }
  }

  // K vs K
  if (pieces.length === 0) return true;

  // K + B vs K or K + N vs K
  if (pieces.length === 1) {
    const t = pieces[0].type;
    return t === PIECES.BISHOP || t === PIECES.KNIGHT;
  }

  // K + B vs K + B where both bishops are on the same color squares
  if (pieces.length === 2) {
    const [a, b] = pieces;
    if (
      a.type === PIECES.BISHOP &&
      b.type === PIECES.BISHOP &&
      a.color !== b.color &&
      isLightSquare(a.sq) === isLightSquare(b.sq)
    ) {
      return true;
    }
  }

  return false;
}

function buildSAN(prevState, move, legalMoves, nextState) {
  if (move.castle === "K" || move.castle === "k") {
    const suffix =
      nextState.status === "checkmate"
        ? "#"
        : nextState.status === "check"
        ? "+"
        : "";
    return "O-O" + suffix;
  }
  if (move.castle === "Q" || move.castle === "q") {
    const suffix =
      nextState.status === "checkmate"
        ? "#"
        : nextState.status === "check"
        ? "+"
        : "";
    return "O-O-O" + suffix;
  }

  const fromRC = sqToRC(move.from);
  const toAlg = sqToAlg(move.to);
  let san = "";

  if (move.piece === PIECES.PAWN) {
    if (move.captured) {
      san += FILES[fromRC.c] + "x";
    }
    san += toAlg;
    if (move.promotion) {
      san += "=" + move.promotion.toUpperCase();
    }
  } else {
    san += move.piece.toUpperCase();

    // Disambiguation
    const ambiguous = legalMoves.filter(
      (m) =>
        m.from !== move.from &&
        m.to === move.to &&
        m.piece === move.piece &&
        !m.castle
    );
    if (ambiguous.length > 0) {
      const sameFile = ambiguous.some((m) => (m.from & 7) === fromRC.c);
      const sameRank = ambiguous.some((m) => (m.from >> 3) === fromRC.r);
      if (!sameFile) {
        san += FILES[fromRC.c];
      } else if (!sameRank) {
        san += RANKS[fromRC.r];
      } else {
        san += FILES[fromRC.c] + RANKS[fromRC.r];
      }
    }

    if (move.captured) san += "x";
    san += toAlg;
  }

  if (nextState.status === "checkmate") {
    san += "#";
  } else if (nextState.status === "check") {
    san += "+";
  }

  return san;
}

export function evaluateGameStatus(state, toolRegistry = null) {
  const nextMoves = generateLegalMoves(state, toolRegistry);
  const inCheck = isInCheck(state, state.turn);

  if (nextMoves.length === 0) {
    if (inCheck) {
      return { status: "checkmate", winner: oppositeColor(state.turn) };
    }
    return { status: "stalemate", winner: null };
  }

  if (state.halfMoveClock >= 100) {
    return { status: "draw_fifty", winner: null };
  }

  if (isInsufficientMaterial(state.board)) {
    return { status: "draw_insufficient", winner: null };
  }

  const key = getPositionKey(state);
  if ((state.positionCounts[key] || 0) >= 3) {
    return { status: "draw_repetition", winner: null };
  }

  if (inCheck) {
    return { status: "check", winner: null };
  }

  return { status: "playing", winner: null };
}

export function applyMove(state, moveInput, toolRegistry = null, options = {}) {
  const computeSAN = options.computeSAN !== false;
  const skipHistory = options.skipHistory === true;
  const preLegal = options.legalMoves || null;

  let move = moveInput;
  if (toolRegistry && typeof toolRegistry.onBeforeMove === "function") {
    move = toolRegistry.onBeforeMove(state, move);
    if (!move) return null;
  }

  const next = cloneState(state);
  if (!skipHistory) {
    next.history.push(createSnapshot(state));
  }

  const moving = next.board[move.from];
  if (!moving) {
    throw new Error(`No piece at source square ${sqToAlg(move.from)}`);
  }

  const enemy = oppositeColor(moving.color);
  let capturedPiece = next.board[move.to];

  next.board[move.from] = null;

  if (move.enPassant) {
    const capSq =
      move.enPassantCaptureSq !== undefined
        ? move.enPassantCaptureSq
        : moving.color === COLORS.WHITE
        ? move.to + 8
        : move.to - 8;
    capturedPiece = next.board[capSq];
    next.board[capSq] = null;
  }

  if (move.promotion) {
    next.board[move.to] = makePiece(
      move.promotion,
      moving.color,
      moving.meta,
      moving.id
    );
    if (!next.victoryStats) {
      next.victoryStats = { checksGiven: { w: 0, b: 0 }, promotions: { w: 0, b: 0 } };
    }
    next.victoryStats.promotions[moving.color] += 1;
  } else {
    next.board[move.to] = moving;
  }

  // Handle castling rook move
  if (move.castle === "K") {
    next.board[61] = next.board[63];
    next.board[63] = null;
  } else if (move.castle === "Q") {
    next.board[59] = next.board[56];
    next.board[56] = null;
  } else if (move.castle === "k") {
    next.board[5] = next.board[7];
    next.board[7] = null;
  } else if (move.castle === "q") {
    next.board[3] = next.board[0];
    next.board[0] = null;
  }

  // Update captured list
  if (capturedPiece) {
    next.captured[moving.color].push(capturedPiece.type);
  }

  // Update castling rights on king move
  if (moving.type === PIECES.KING) {
    if (moving.color === COLORS.WHITE) {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
  }

  // Update castling rights on rook move OR rook capture on home square
  if (move.from === 63 || move.to === 63) next.castling.wK = false;
  if (move.from === 56 || move.to === 56) next.castling.wQ = false;
  if (move.from === 7 || move.to === 7) next.castling.bK = false;
  if (move.from === 0 || move.to === 0) next.castling.bQ = false;

  // En passant target
  if (move.doublePush) {
    next.enPassant =
      moving.color === COLORS.WHITE ? move.from - 8 : move.from + 8;
  } else {
    next.enPassant = -1;
  }

  // Clocks
  if (moving.type === PIECES.PAWN || capturedPiece) {
    next.halfMoveClock = 0;
  } else {
    next.halfMoveClock += 1;
  }

  if (moving.color === COLORS.BLACK) {
    next.fullMoveNumber += 1;
  }

  // Advance ply and clean up expired card modifiers / piece meta
  next.ply = (state.ply || 0) + 1;
  if (next.boardModifiers) {
    for (const k of Object.keys(next.boardModifiers)) {
      const mod = next.boardModifiers[k];
      if (mod && mod.untilPly !== undefined && mod.untilPly <= next.ply) {
        delete next.boardModifiers[k];
      }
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

  // Handle Doppelzug (extraTurnFor): keeps turn on a quiet non-check move
  const matchesFilter =
    !state.extraTurnFilter || moving.type === state.extraTurnFilter;
  const keepTurn =
    state.extraTurnFor === moving.color &&
    matchesFilter &&
    !capturedPiece &&
    !isInCheck(next, enemy);
  next.extraTurnFor = null;
  next.extraTurnFilter = null;
  next.cardUsedThisTurn = false;
  next.turn = keepTurn ? moving.color : enemy;

  // Repetition count
  const key = getPositionKey(next);
  next.positionCounts[key] = (next.positionCounts[key] || 0) + 1;

  // Run tool after-move hook if any
  let finalState = next;
  if (toolRegistry && typeof toolRegistry.onAfterMove === "function") {
    finalState = toolRegistry.onAfterMove(finalState, move);
  }

  if (computeSAN) {
    const statusInfo = evaluateGameStatus(finalState, toolRegistry);
    finalState.status = statusInfo.status;
    finalState.winner = statusInfo.winner;
    if (statusInfo.status === "check" || statusInfo.status === "checkmate") {
      if (!finalState.victoryStats) {
        finalState.victoryStats = { checksGiven: { w: 0, b: 0 }, promotions: { w: 0, b: 0 } };
      }
      finalState.victoryStats.checksGiven[moving.color] += 1;
    }

    const legalForSAN = preLegal || generateLegalMoves(state, toolRegistry);
    const san = buildSAN(state, move, legalForSAN, finalState);
    finalState.lastMove = {
      from: move.from,
      to: move.to,
      piece: move.piece,
      color: moving.color,
      captured: capturedPiece ? capturedPiece.type : null,
      promotion: move.promotion || null,
      castle: move.castle || null,
      enPassant: Boolean(move.enPassant),
      san,
      uci: sqToAlg(move.from) + sqToAlg(move.to) + (move.promotion || ""),
    };
    finalState.moves.push(finalState.lastMove);
  } else {
    finalState.lastMove = {
      from: move.from,
      to: move.to,
      piece: move.piece,
      color: moving.color,
      captured: capturedPiece ? capturedPiece.type : null,
      promotion: move.promotion || null,
      castle: move.castle || null,
      enPassant: Boolean(move.enPassant),
    };
  }

  return finalState;
}

export function undoMove(state) {
  if (!state.history || state.history.length === 0) {
    return null;
  }
  const prev = state.history[state.history.length - 1];
  return {
    ...prev,
    board: prev.board.map((p) => (p ? { ...p, meta: { ...p.meta } } : null)),
    castling: { ...prev.castling },
    captured: {
      w: prev.captured.w.slice(),
      b: prev.captured.b.slice(),
    },
    positionCounts: { ...prev.positionCounts },
    tools: {
      w: prev.tools.w.map((t) => ({ ...t })),
      b: prev.tools.b.map((t) => ({ ...t })),
    },
    boardModifiers: { ...prev.boardModifiers },
    history: state.history.slice(0, -1),
    moves: state.moves.slice(0, -1),
  };
}

export function findLegalMove(state, from, to, promotion = null, toolRegistry = null) {
  const legal = generateLegalMoves(state, toolRegistry);
  return (
    legal.find(
      (m) =>
        m.from === from &&
        m.to === to &&
        (m.promotion ? m.promotion === (promotion || PIECES.QUEEN) : true)
    ) || null
  );
}

/**
 * Perft node counter for move-generation verification.
 */
export function perft(state, depth, toolRegistry = null) {
  if (depth === 0) return 1;
  const moves = generateLegalMoves(state, toolRegistry);
  if (depth === 1) return moves.length;

  let nodes = 0;
  for (let i = 0; i < moves.length; i++) {
    const child = applyMove(state, moves[i], toolRegistry, {
      computeSAN: false,
      skipHistory: true,
    });
    nodes += perft(child, depth - 1, toolRegistry);
  }
  return nodes;
}
