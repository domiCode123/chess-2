import { FILES, RANKS, PIECE_NAMES_DE, sqToAlg, sqToRC } from "../engine/constants.js";
import { findKing } from "../engine/rules.js";
import { getPieceSVG } from "./pieces.js";

/**
 * Interactive 8x8 chess board component supporting:
 * - Click-to-select & click-to-move
 * - Pointer drag-and-drop (mouse + touch)
 * - Legal move hints, capture rings, last-move highlight, check highlight
 * - Board flipping & coordinate display
 */
export class ChessBoardUI {
  constructor(containerEl, callbacks = {}) {
    this.containerEl = containerEl;
    this.callbacks = callbacks;
    this.flipped = false;
    this.showCoordinates = true;
    this.selectedSq = -1;
    this.legalMovesForSelected = [];
    this.allLegalMoves = [];
    this.state = null;
    this.interactive = true;

    this._drag = null;
    this._cardTargetMode = null; // { squares: Set<number>, selectedFirstSq: number, onSelectSquare: fn }
    this._squareEls = new Array(64);
    this._buildGrid();
    this._bindEvents();
  }

  setCardTargetMode({ squares = [], selectedFirstSq = -1, onSelectSquare }) {
    this.clearSelection();
    this._cardTargetMode = {
      squares: new Set(squares),
      selectedFirstSq,
      onSelectSquare,
    };
    this._updateHighlights();
  }

  clearCardTargetMode() {
    this._cardTargetMode = null;
    this._updateHighlights();
  }

  _buildGrid() {
    this.containerEl.innerHTML = "";
    this.containerEl.classList.add("chess-board");
    this.containerEl.setAttribute("role", "grid");
    this.containerEl.setAttribute("aria-label", "Schachbrett");

    for (let i = 0; i < 64; i++) {
      const btn = document.createElement("div");
      btn.className = "square";
      btn.setAttribute("role", "gridcell");
      btn.setAttribute("tabindex", "-1");
      this.containerEl.appendChild(btn);
      this._squareEls[i] = btn;
    }
  }

  _bindEvents() {
    this.containerEl.addEventListener("pointerdown", (e) => this._onPointerDown(e));
    window.addEventListener("pointermove", (e) => this._onPointerMove(e));
    window.addEventListener("pointerup", (e) => this._onPointerUp(e));
    window.addEventListener("pointercancel", () => this._cancelDrag());
  }

  setOptions({ flipped, showCoordinates, interactive }) {
    if (typeof flipped === "boolean") this.flipped = flipped;
    if (typeof showCoordinates === "boolean") this.showCoordinates = showCoordinates;
    if (typeof interactive === "boolean") this.interactive = interactive;
    if (this.state) this.render(this.state, this.allLegalMoves);
  }

  clearSelection() {
    this.selectedSq = -1;
    this.legalMovesForSelected = [];
    this._updateHighlights();
  }

  _getSquareAtPoint(clientX, clientY) {
    const rect = this.containerEl.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX >= rect.right ||
      clientY < rect.top ||
      clientY >= rect.bottom
    ) {
      return -1;
    }
    const visCol = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const visRow = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (visCol < 0 || visCol > 7 || visRow < 0 || visRow > 7) return -1;
    const r = this.flipped ? 7 - visRow : visRow;
    const c = this.flipped ? 7 - visCol : visCol;
    return (r << 3) | c;
  }

  _onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!this.state || !this.interactive) return;

    const sq = this._getSquareAtPoint(e.clientX, e.clientY);
    if (sq === -1) return;

    // Card targeting mode intercepts clicks on highlighted squares
    if (this._cardTargetMode) {
      if (this._cardTargetMode.squares.has(sq)) {
        const cb = this._cardTargetMode.onSelectSquare;
        if (typeof cb === "function") cb(sq);
      }
      e.preventDefault();
      return;
    }

    // If a piece is already selected and user clicks a legal destination
    if (this.selectedSq !== -1 && sq !== this.selectedSq) {
      const targetMoves = this.legalMovesForSelected.filter((m) => m.to === sq);
      if (targetMoves.length > 0) {
        this._dispatchMove(targetMoves);
        return;
      }
    }

    const piece = this.state.board[sq];
    if (piece && piece.color === this.state.turn) {
      const wasAlreadySelected = this.selectedSq === sq;
      const legalFrom = this.allLegalMoves.filter((m) => m.from === sq);
      this.selectedSq = sq;
      this.legalMovesForSelected = legalFrom;
      this._updateHighlights();

      // Prepare potential drag
      const ghost = document.createElement("div");
      ghost.className = "drag-ghost";
      ghost.innerHTML = getPieceSVG(piece.type, piece.color);
      document.body.appendChild(ghost);
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;

      this._drag = {
        fromSq: sq,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        deselectOnClick: wasAlreadySelected,
        ghost,
        pointerId: e.pointerId,
      };
      e.preventDefault();
    } else {
      this.clearSelection();
    }
  }

  _onPointerMove(e) {
    if (!this._drag || e.pointerId !== this._drag.pointerId) return;
    const dx = e.clientX - this._drag.startX;
    const dy = e.clientY - this._drag.startY;
    if (!this._drag.active && Math.hypot(dx, dy) > 4) {
      this._drag.active = true;
      this._drag.ghost.classList.add("visible");
      const srcEl = this._getCellElement(this._drag.fromSq);
      if (srcEl) srcEl.classList.add("dragging-source");
    }
    if (this._drag.active) {
      this._drag.ghost.style.left = `${e.clientX}px`;
      this._drag.ghost.style.top = `${e.clientY}px`;
      const overSq = this._getSquareAtPoint(e.clientX, e.clientY);
      this._highlightDropTarget(overSq);
    }
  }

  _onPointerUp(e) {
    if (!this._drag || e.pointerId !== this._drag.pointerId) return;
    const { fromSq, active, ghost, deselectOnClick } = this._drag;
    ghost.remove();
    const srcEl = this._getCellElement(fromSq);
    if (srcEl) srcEl.classList.remove("dragging-source");
    this._highlightDropTarget(-1);
    this._drag = null;

    if (active) {
      const toSq = this._getSquareAtPoint(e.clientX, e.clientY);
      if (toSq !== -1 && toSq !== fromSq) {
        const targetMoves = this.allLegalMoves.filter(
          (m) => m.from === fromSq && m.to === toSq
        );
        if (targetMoves.length > 0) {
          this._dispatchMove(targetMoves);
        }
      }
    } else if (deselectOnClick) {
      this.clearSelection();
    }
  }

  _cancelDrag() {
    if (!this._drag) return;
    this._drag.ghost.remove();
    const srcEl = this._getCellElement(this._drag.fromSq);
    if (srcEl) srcEl.classList.remove("dragging-source");
    this._highlightDropTarget(-1);
    this._drag = null;
  }

  _highlightDropTarget(sq) {
    for (const el of this._squareEls) {
      el.classList.remove("drag-over");
    }
    if (sq !== -1) {
      const el = this._getCellElement(sq);
      if (el) el.classList.add("drag-over");
    }
  }

  _dispatchMove(matchingMoves) {
    if (matchingMoves.length > 1 && matchingMoves.some((m) => m.promotion)) {
      if (typeof this.callbacks.onPromotionNeeded === "function") {
        this.callbacks.onPromotionNeeded(matchingMoves);
      }
      this.clearSelection();
      return;
    }
    const move = matchingMoves[0];
    this.clearSelection();
    if (typeof this.callbacks.onMove === "function") {
      this.callbacks.onMove(move);
    }
  }

  _getCellElement(sq) {
    const { r, c } = sqToRC(sq);
    const visRow = this.flipped ? 7 - r : r;
    const visCol = this.flipped ? 7 - c : c;
    return this._squareEls[(visRow << 3) | visCol] || null;
  }

  render(state, legalMoves = []) {
    this.state = state;
    this.allLegalMoves = legalMoves;
    if (this.selectedSq !== -1) {
      const p = state.board[this.selectedSq];
      if (!p || p.color !== state.turn) {
        this.selectedSq = -1;
        this.legalMovesForSelected = [];
      } else {
        this.legalMovesForSelected = legalMoves.filter(
          (m) => m.from === this.selectedSq
        );
      }
    }

    const inCheck =
      state.status === "check" || state.status === "checkmate";
    const kingInCheckSq = inCheck ? findKing(state.board, state.turn) : -1;

    for (let visIdx = 0; visIdx < 64; visIdx++) {
      const visRow = visIdx >> 3;
      const visCol = visIdx & 7;
      const r = this.flipped ? 7 - visRow : visRow;
      const c = this.flipped ? 7 - visCol : visCol;
      const sq = (r << 3) | c;
      const el = this._squareEls[visIdx];
      const isLight = (r + c) % 2 === 0;
      const piece = state.board[sq];

      el.dataset.sq = String(sq);
      el.dataset.alg = sqToAlg(sq);
      el.className = `square ${isLight ? "light" : "dark"}`;

      if (
        state.lastMove &&
        state.lastMove.from >= 0 &&
        (state.lastMove.from === sq || state.lastMove.to === sq)
      ) {
        el.classList.add("last-move");
      }
      if (sq === kingInCheckSq) {
        el.classList.add("in-check");
      }

      const ply = state.ply || 0;
      const mod = state.boardModifiers?.[sq];
      const hasWall = Boolean(mod && mod.type === "wall" && mod.untilPly > ply);
      if (hasWall) {
        el.classList.add("has-wall");
      }
      const isFrozen = Boolean(piece && piece.meta?.frozenUntilPly > ply);
      const isShielded = Boolean(piece && piece.meta?.shieldUntilPly > ply);
      const isKnightBoost = Boolean(
        piece && (piece.meta?.knightBoostPly === ply || piece.meta?.boostPly === ply)
      );
      if (isFrozen) {
        el.classList.add("is-frozen");
      }

      const alg = sqToAlg(sq);
      const labelParts = [alg];
      if (piece) {
        const colorName = piece.color === "w" ? "Weiß" : "Schwarz";
        labelParts.push(`${colorName} ${PIECE_NAMES_DE[piece.type]}`);
      } else if (hasWall) {
        labelParts.push("Barriere");
      } else {
        labelParts.push("leer");
      }
      el.setAttribute("aria-label", labelParts.join(", "));

      let html = "";
      if (hasWall) {
        html += `<div class="wall-overlay" aria-hidden="true">🧱</div>`;
      }
      if (piece) {
        html += `<div class="piece-wrap">${getPieceSVG(piece.type, piece.color)}</div>`;
        if (isShielded) {
          html += `<span class="piece-badge badge-shield" title="Schildwall aktiv">🛡</span>`;
        } else if (isFrozen) {
          html += `<span class="piece-badge badge-freeze" title="Eingefroren">❄</span>`;
        } else if (isKnightBoost) {
          html += `<span class="piece-badge badge-knight" title="Geister-Sprung aktiv">♞</span>`;
        }
      }
      if (this.showCoordinates) {
        if (visCol === 0) {
          html += `<span class="coord coord-rank">${RANKS[r]}</span>`;
        }
        if (visRow === 7) {
          html += `<span class="coord coord-file">${FILES[c]}</span>`;
        }
      }
      el.innerHTML = html;
    }

    this._updateHighlights();
  }

  _updateHighlights() {
    for (const el of this._squareEls) {
      el.classList.remove(
        "selected",
        "hint-move",
        "hint-capture",
        "card-target",
        "card-target-selected"
      );
    }
    if (this._cardTargetMode) {
      if (this._cardTargetMode.selectedFirstSq >= 0) {
        const firstEl = this._getCellElement(this._cardTargetMode.selectedFirstSq);
        if (firstEl) firstEl.classList.add("card-target-selected");
      }
      for (const sq of this._cardTargetMode.squares) {
        const el = this._getCellElement(sq);
        if (el) el.classList.add("card-target");
      }
      return;
    }
    if (this.selectedSq !== -1) {
      const selEl = this._getCellElement(this.selectedSq);
      if (selEl) selEl.classList.add("selected");
    }
    const seen = new Set();
    for (const move of this.legalMovesForSelected) {
      if (seen.has(move.to)) continue;
      seen.add(move.to);
      const el = this._getCellElement(move.to);
      if (!el) continue;
      const isCapture =
        Boolean(this.state && this.state.board[move.to]) || move.enPassant;
      el.classList.add(isCapture ? "hint-capture" : "hint-move");
    }
  }
}
