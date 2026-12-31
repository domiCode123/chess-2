import { COLORS, INITIAL_FEN, PROMOTION_PIECES, algToSq, oppositeColor } from "./engine/constants.js";
import { createDefaultToolRegistry } from "./engine/hooks.js";
import { createInitialState, loadFEN, toFEN } from "./engine/state.js";
import {
  applyMove,
  evaluateGameStatus,
  findLegalMove,
  generateLegalMoves,
  undoMove,
} from "./engine/rules.js";
import { chooseBestAction, getMaterialAdvantage } from "./engine/ai.js";
import { loadPrefs, loadSavedGame, saveGame, savePrefs } from "./storage.js";
import { soundEngine } from "./audio.js";
import { ChessBoardUI } from "./ui/board.js";
import { playCardFX, renderCardIcon } from "./ui/fx.js";
import { PIECE_PRESETS, PIECE_UNICODE, computePiecePalette, getPieceSVG } from "./ui/pieces.js";
import { P2PConnection } from "./p2p.js";
import {
  CARD_CATEGORIES,
  CARD_POOL,
  assignDecks,
  dealDeckForConfig,
  dealRandomCards,
  getCardCountForDifficulty,
  getCardDef,
  getCardStatus,
  getValidCardTargets,
  playCard,
  registerCardHooks,
} from "./engine/cards.js";
import {
  VICTORY_CARD_POOL,
  assignVictoryCards,
  checkVictoryCards,
  dealVictoryCards,
  evaluateVictoryCard,
  getVictoryCardDef,
} from "./engine/victory-cards.js";

const toolRegistry = createDefaultToolRegistry();
registerCardHooks(toolRegistry);

const TIME_CONTROLS = {
  none: null,
  "180+2": { base: 180000, inc: 2000 },
  "300+0": { base: 300000, inc: 0 },
  "600+0": { base: 600000, inc: 0 },
  "900+10": { base: 900000, inc: 10000 },
};

const CAPTURE_ORDER = { q: 5, r: 4, b: 3, n: 2, p: 1 };

const els = {
  board: document.getElementById("board"),
  victoryPill: document.getElementById("victory-pill"),
  crazyPill: document.getElementById("crazy-pill"),
  p2pPill: document.getElementById("p2p-pill"),
  pwaStatus: document.getElementById("pwa-status"),
  btnInstall: document.getElementById("btn-install"),
  btnAllCards: document.getElementById("btn-all-cards"),
  playerTop: document.getElementById("player-top"),
  playerBottom: document.getElementById("player-bottom"),
  nameTop: document.getElementById("name-top"),
  nameBottom: document.getElementById("name-bottom"),
  capturedTop: document.getElementById("captured-top"),
  capturedBottom: document.getElementById("captured-bottom"),
  clockTop: document.getElementById("clock-top"),
  clockBottom: document.getElementById("clock-bottom"),
  statusBanner: document.getElementById("status-banner"),
  statusText: document.getElementById("status-text"),
  statusSub: document.getElementById("status-sub"),
  p2pRequestBar: document.getElementById("p2p-request-bar"),
  p2pRequestText: document.getElementById("p2p-request-text"),
  btnReqAccept: document.getElementById("btn-req-accept"),
  btnReqDecline: document.getElementById("btn-req-decline"),
  modeLabel: document.getElementById("mode-label"),
  moveList: document.getElementById("move-list"),
  moveCount: document.getElementById("move-count"),
  btnNewGame: document.getElementById("btn-new-game"),
  btnP2P: document.getElementById("btn-p2p"),
  btnUndo: document.getElementById("btn-undo"),
  btnFlip: document.getElementById("btn-flip"),
  btnFen: document.getElementById("btn-fen"),
  btnRematch: document.getElementById("btn-rematch"),
  btnDraw: document.getElementById("btn-draw"),
  btnResign: document.getElementById("btn-resign"),
  selectTheme: document.getElementById("select-theme"),
  selectSound: document.getElementById("select-sound"),
  selectPieceStyle: document.getElementById("select-piece-style"),
  colorPieceW: document.getElementById("color-piece-w"),
  colorPieceB: document.getElementById("color-piece-b"),
  checkCoords: document.getElementById("check-coords"),
  checkAutoflip: document.getElementById("check-autoflip"),
  modalPromo: document.getElementById("modal-promo"),
  promoGrid: document.getElementById("promo-grid"),
  modalNew: document.getElementById("modal-new"),
  newMode: document.getElementById("new-mode"),
  aiOptions: document.getElementById("ai-options"),
  newDifficulty: document.getElementById("new-difficulty"),
  newColor: document.getElementById("new-color"),
  newAiCards: document.getElementById("new-ai-cards"),
  newTime: document.getElementById("new-time"),
  btnNewCancel: document.getElementById("btn-new-cancel"),
  btnNewConfirm: document.getElementById("btn-new-confirm"),
  modalFen: document.getElementById("modal-fen"),
  fenInput: document.getElementById("fen-input"),
  btnFenCopy: document.getElementById("btn-fen-copy"),
  btnFenLoad: document.getElementById("btn-fen-load"),
  btnFenClose: document.getElementById("btn-fen-close"),
  modalP2P: document.getElementById("modal-p2p"),
  tabP2PHost: document.getElementById("tab-p2p-host"),
  tabP2PJoin: document.getElementById("tab-p2p-join"),
  paneP2PHost: document.getElementById("pane-p2p-host"),
  paneP2PJoin: document.getElementById("pane-p2p-join"),
  p2pHostColor: document.getElementById("p2p-host-color"),
  p2pHostTime: document.getElementById("p2p-host-time"),
  btnP2PCreateOffer: document.getElementById("btn-p2p-create-offer"),
  p2pOfferOut: document.getElementById("p2p-offer-out"),
  btnP2PCopyOffer: document.getElementById("btn-p2p-copy-offer"),
  btnP2PCopyLink: document.getElementById("btn-p2p-copy-link"),
  p2pAnswerIn: document.getElementById("p2p-answer-in"),
  btnP2PConnect: document.getElementById("btn-p2p-connect"),
  p2pOfferIn: document.getElementById("p2p-offer-in"),
  btnP2PCreateAnswer: document.getElementById("btn-p2p-create-answer"),
  p2pAnswerOut: document.getElementById("p2p-answer-out"),
  btnP2PCopyAnswer: document.getElementById("btn-p2p-copy-answer"),
  p2pModalStatus: document.getElementById("p2p-modal-status"),
  btnP2PDisconnect: document.getElementById("btn-p2p-disconnect"),
  btnP2PClose: document.getElementById("btn-p2p-close"),
  opponentCardsCount: document.getElementById("opponent-cards-count"),
  opponentCardsSection: document.getElementById("opponent-cards-section"),
  opponentCardsHand: document.getElementById("opponent-cards-hand"),
  cardTargetBanner: document.getElementById("card-target-banner"),
  cardTargetText: document.getElementById("card-target-text"),
  btnCardCancel: document.getElementById("btn-card-cancel"),
  cardsColumn: document.getElementById("cards-column"),
  cardsOverlayBackdrop: document.getElementById("cards-overlay-backdrop"),
  cardsOverlayHeader: document.getElementById("cards-overlay-header"),
  btnCardsOverlay: document.getElementById("btn-cards-overlay"),
  cardsOverlayLabel: document.getElementById("cards-overlay-label"),
  btnCardsOverlayClose: document.getElementById("btn-cards-overlay-close"),
  cardsHand: document.getElementById("cards-hand"),
  panelVictory: document.getElementById("panel-victory"),
  victoryBadge: document.getElementById("victory-badge"),
  victoryHand: document.getElementById("victory-hand"),
  opponentVictorySection: document.getElementById("opponent-victory-section"),
  opponentVictoryHand: document.getElementById("opponent-victory-hand"),
  newCardsDiff: document.getElementById("new-cards-diff"),
  newCardsPick: document.getElementById("new-cards-pick"),
  newCrazyMode: document.getElementById("new-crazy-mode"),
  newVictoryMode: document.getElementById("new-victory-mode"),
  newVictoryOptions: document.getElementById("new-victory-options"),
  newVictoryShared: document.getElementById("new-victory-shared"),
  newRevealCards: document.getElementById("new-reveal-cards"),
  p2pHostCardsDiff: document.getElementById("p2p-host-cards-diff"),
  p2pHostCardsPick: document.getElementById("p2p-host-cards-pick"),
  p2pHostCrazyMode: document.getElementById("p2p-host-crazy-mode"),
  p2pHostVictoryMode: document.getElementById("p2p-host-victory-mode"),
  p2pVictoryOptions: document.getElementById("p2p-victory-options"),
  p2pHostVictoryShared: document.getElementById("p2p-host-victory-shared"),
  p2pHostRevealCards: document.getElementById("p2p-host-reveal-cards"),
  modalDeck: document.getElementById("modal-deck"),
  deckTitle: document.getElementById("deck-title"),
  deckProgress: document.getElementById("deck-progress"),
  deckSearch: document.getElementById("deck-search"),
  deckFilters: document.getElementById("deck-filters"),
  deckPoolInfo: document.getElementById("deck-pool-info"),
  deckGrid: document.getElementById("deck-grid"),
  btnDeckCancel: document.getElementById("btn-deck-cancel"),
  btnDeckRandom: document.getElementById("btn-deck-random"),
  btnDeckConfirm: document.getElementById("btn-deck-confirm"),
  modalCatalog: document.getElementById("modal-catalog"),
  catalogCount: document.getElementById("catalog-count"),
  catalogSearch: document.getElementById("catalog-search"),
  catalogFilters: document.getElementById("catalog-filters"),
  catalogGrid: document.getElementById("catalog-grid"),
  catalogPoolInfo: document.getElementById("catalog-pool-info"),
  btnCatalogClose: document.getElementById("btn-catalog-close"),
  modalCardConfirm: document.getElementById("modal-card-confirm"),
  cardConfirmTitle: document.getElementById("card-confirm-title"),
  cardConfirmType: document.getElementById("card-confirm-type"),
  cardConfirmDesc: document.getElementById("card-confirm-desc"),
  btnCardConfirmCancel: document.getElementById("btn-card-confirm-cancel"),
  btnCardConfirmOk: document.getElementById("btn-card-confirm-ok"),
  toast: document.getElementById("toast"),
};

let prefs = loadPrefs();
let state = createInitialState(INITIAL_FEN);
let initialFen = INITIAL_FEN;
let gameConfig = {
  mode: "local", // "local" | "ai" | "p2p"
  difficulty: "medium",
  humanColor: COLORS.WHITE,
  aiUseCards: true,
  timeControlKey: "none",
  cardDifficulty: "normal", // "classic" | "easy" | "normal" | "hard"
  cardSelection: "random", // "random" | "pick"
  crazyMode: false,
  victoryMode: false,
  victoryShared: false,
  revealOpponentCards: false,
};
let flipped = false;
let clocks = null; // { w: ms, b: ms, inc: ms, running: boolean, lastTick: number }
let clockTimerId = null;
let aiThinking = false;
let aiTimerId = null;
let aiWorker = null;
let aiRequestId = 0;
let manualEnd = null; // { status, winner, label }
let toastTimerId = null;
let deferredInstallPrompt = null;
let p2p = null;
let p2pConnected = false;
let p2pRole = null; // "host" | "guest"
let p2pPendingRequest = null; // "draw" | "rematch" | null
let p2pLastOfferCode = "";
let p2pHostSetup = {
  hostColor: COLORS.WHITE,
  timeControlKey: "none",
  cardDifficulty: "normal",
  cardSelection: "random",
  crazyMode: false,
  victoryMode: false,
  victoryShared: false,
  revealOpponentCards: false,
};
let activeCardTarget = null; // { cardId, firstSq }
let deckPickerSession = null; // { count, label, selectedIds, onComplete }
let pendingConfirmCardId = null;

const boardUI = new ChessBoardUI(els.board, {
  onMove: (move) => handleHumanMove(move),
  onPromotionNeeded: (moves) => openPromotionModal(moves),
});

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add("visible");
  clearTimeout(toastTimerId);
  toastTimerId = setTimeout(() => els.toast.classList.remove("visible"), 2200);
}

function isGameOver() {
  if (manualEnd) return true;
  return (
    state.status === "checkmate" ||
    state.status === "stalemate" ||
    state.status === "draw_fifty" ||
    state.status === "draw_repetition" ||
    state.status === "draw_insufficient"
  );
}

function isHumanTurn() {
  if (isGameOver() || aiThinking) return false;
  if (gameConfig.mode === "ai") {
    return state.turn === gameConfig.humanColor;
  }
  if (gameConfig.mode === "p2p") {
    return p2pConnected && state.turn === gameConfig.humanColor;
  }
  return true;
}

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function stopClockTicker() {
  if (clockTimerId !== null) {
    clearInterval(clockTimerId);
    clockTimerId = null;
  }
}

function startClockTicker() {
  stopClockTicker();
  if (!clocks || isGameOver()) return;
  clocks.lastTick = performance.now();
  clockTimerId = setInterval(() => {
    if (!clocks || isGameOver() || state.moves.length === 0) return;
    const now = performance.now();
    const dt = now - clocks.lastTick;
    clocks.lastTick = now;
    const turn = state.turn;
    clocks[turn] = Math.max(0, clocks[turn] - dt);
    if (clocks[turn] === 0) {
      manualEnd = {
        status: "timeout",
        winner: oppositeColor(turn),
        label:
          turn === COLORS.WHITE
            ? "Zeit abgelaufen – Schwarz gewinnt!"
            : "Zeit abgelaufen – Weiß gewinnt!",
      };
      stopClockTicker();
      soundEngine.playGameOver();
      persistGame();
      renderAll();
      return;
    }
    renderClocks();
  }, 150);
}

function hasClockForTimeControl(timeControlKey) {
  return Boolean(TIME_CONTROLS[timeControlKey]);
}

function initClocks(timeControlKey) {
  const tc = TIME_CONTROLS[timeControlKey];
  if (!tc) {
    clocks = null;
    stopClockTicker();
    return;
  }
  clocks = {
    w: tc.base,
    b: tc.base,
    inc: tc.inc,
    lastTick: performance.now(),
  };
  startClockTicker();
}

function persistGame() {
  saveGame({
    initialFen,
    uciMoves: state.moves.filter((m) => !m.isCard && m.uci && m.uci.length >= 4).map((m) => m.uci),
    gameConfig,
    flipped,
    clocks: clocks ? { w: clocks.w, b: clocks.b, inc: clocks.inc } : null,
    manualEnd,
    tools: state.tools,
    victoryCards: state.victoryCards,
    victoryStats: state.victoryStats,
  });
}

function restoreGame() {
  const saved = loadSavedGame();
  if (!saved) return false;
  try {
    let s = loadFEN(saved.initialFen);
    for (const uci of saved.uciMoves) {
      const from = algToSq(uci.slice(0, 2));
      const to = algToSq(uci.slice(2, 4));
      const promo = uci.length === 5 ? uci[4] : null;
      const move = findLegalMove(s, from, to, promo, toolRegistry);
      if (!move) break;
      s = applyMove(s, move, toolRegistry);
    }
    initialFen = saved.initialFen;
    state = s;
    const st = evaluateGameStatus(state, toolRegistry);
    state.status = st.status;
    state.winner = st.winner;
    gameConfig = { ...gameConfig, ...(saved.gameConfig || {}) };
    if (gameConfig.mode === "p2p") {
      // Never restore a disconnected P2P session as active across reloads
      gameConfig.mode = "local";
    }
    // Restore or initialize Spezial-Karten
    state.hasClock = hasClockForTimeControl(gameConfig.timeControlKey);
    if (saved.tools && (saved.tools.w?.length || saved.tools.b?.length)) {
      state.tools = saved.tools;
    } else if (gameConfig.cardDifficulty !== "classic" || gameConfig.crazyMode) {
      const hasClock = state.hasClock;
      const aiNoCards = gameConfig.mode === "ai" && !gameConfig.aiUseCards;
      state = assignDecks(
        state,
        dealDeckForConfig(gameConfig.cardDifficulty, gameConfig.crazyMode, {
          hasClock,
          opponentHasCards: !(aiNoCards && gameConfig.humanColor === COLORS.WHITE),
        }),
        dealDeckForConfig(gameConfig.cardDifficulty, gameConfig.crazyMode, {
          hasClock,
          opponentHasCards: !(aiNoCards && gameConfig.humanColor === COLORS.BLACK),
        })
      );
    }
    // Restore or initialize Gewinnkarten
    if (saved.victoryCards && (saved.victoryCards.w?.length || saved.victoryCards.b?.length)) {
      state.victoryCards = saved.victoryCards;
    } else if (gameConfig.victoryMode) {
      if (gameConfig.victoryShared) {
        const shared = dealVictoryCards(3);
        state = assignVictoryCards(state, shared, shared);
      } else {
        state = assignVictoryCards(state, dealVictoryCards(3), dealVictoryCards(3));
      }
    }
    if (saved.victoryStats) {
      state.victoryStats = saved.victoryStats;
    }
    flipped = Boolean(saved.flipped);
    manualEnd = saved.manualEnd || null;
    if (saved.clocks && TIME_CONTROLS[gameConfig.timeControlKey]) {
      clocks = {
        w: saved.clocks.w,
        b: saved.clocks.b,
        inc: saved.clocks.inc,
        lastTick: performance.now(),
      };
      if (!isGameOver()) startClockTicker();
    } else {
      clocks = null;
    }
    return true;
  } catch {
    return false;
  }
}

function playMoveSound(nextState, move) {
  if (isGameOver()) {
    soundEngine.playGameOver();
  } else if (nextState.status === "check") {
    soundEngine.playCheck();
  } else if (move.promotion) {
    soundEngine.playPromote();
  } else if (move.castle) {
    soundEngine.playCastle();
  } else if (move.captured) {
    soundEngine.playCapture();
  } else {
    soundEngine.playMove();
  }
}

function checkAndHandleVictoryCards(preferredColor = null) {
  if (!gameConfig.victoryMode || isGameOver()) return false;
  const hit = checkVictoryCards(state, preferredColor);
  if (!hit) return false;
  const winnerName = hit.winner === COLORS.WHITE ? "Weiß" : "Schwarz";
  manualEnd = {
    status: "victory_card",
    winner: hit.winner,
    label: `🏆 ${winnerName} gewinnt durch ${hit.card.icon} ${hit.card.name}!`,
  };
  stopClockTicker();
  soundEngine.playGameOver();
  showToast(`${hit.card.icon} ${hit.card.name} erfüllt!`);
  return true;
}

function renderVictoryPanel() {
  const show = Boolean(gameConfig.victoryMode);
  els.victoryPill.hidden = !show;
  els.panelVictory.hidden = !show;
  if (!show) return;

  const isShared = Boolean(gameConfig.victoryShared);
  const reveal = Boolean(gameConfig.revealOpponentCards);
  els.victoryBadge.textContent = isShared
    ? "Gemeinsam · 3 Ziele"
    : reveal
    ? "Offen · 3 Ziele"
    : "Geheim · 3 Ziele";

  const myColor = getDisplayedHandColor();
  const oppColor = oppositeColor(myColor);
  const ids = state.victoryCards?.[myColor] || [];
  els.victoryHand.innerHTML = "";

  for (const id of ids) {
    const def = getVictoryCardDef(id);
    if (!def) continue;
    const ev = evaluateVictoryCard(state, myColor, id);
    const pct = Math.round(Math.max(0, Math.min(1, ev.ratio)) * 100);
    let progressLabel = ev.progressText;
    if (isShared && reveal) {
      const oppEv = evaluateVictoryCard(state, oppColor, id);
      progressLabel = `Du: ${ev.progressText} · Gegner: ${oppEv.progressText}`;
    }
    const div = document.createElement("div");
    div.className = `victory-card${ev.achieved ? " achieved" : ""}`;
    div.innerHTML = `
      <div class="victory-card-top">
        <span class="victory-card-name"><span>${def.icon}</span><span>${def.name}</span></span>
        <span class="victory-progress-text">${progressLabel}</span>
      </div>
      <div class="victory-card-desc">${def.description}</div>
      <div class="victory-bar"><div class="victory-bar-fill" style="width:${pct}%"></div></div>
    `;
    els.victoryHand.appendChild(div);
  }

  // Separate opponent victory cards when not shared and revealOpponentCards is enabled
  const showOppVictory = !isShared && reveal;
  els.opponentVictorySection.hidden = !showOppVictory;
  if (showOppVictory) {
    const oppIds = state.victoryCards?.[oppColor] || [];
    els.opponentVictoryHand.innerHTML = "";
    for (const id of oppIds) {
      const def = getVictoryCardDef(id);
      if (!def) continue;
      const ev = evaluateVictoryCard(state, oppColor, id);
      const pct = Math.round(Math.max(0, Math.min(1, ev.ratio)) * 100);
      const div = document.createElement("div");
      div.className = `victory-card opp-victory${ev.achieved ? " achieved" : ""}`;
      div.innerHTML = `
        <div class="victory-card-top">
          <span class="victory-card-name"><span>${def.icon}</span><span>${def.name}</span></span>
          <span class="victory-progress-text">${ev.progressText}</span>
        </div>
        <div class="victory-card-desc">${def.description}</div>
        <div class="victory-bar"><div class="victory-bar-fill" style="width:${pct}%"></div></div>
      `;
      els.opponentVictoryHand.appendChild(div);
    }
  }
}

function commitMove(move, options = {}) {
  const fromRemote = options.fromRemote === true;
  const prevTurn = state.turn;
  const next = applyMove(state, move, toolRegistry);
  if (!next) return;

  if (clocks && state.moves.length > 0) {
    clocks[prevTurn] += clocks.inc;
    clocks.lastTick = performance.now();
  } else if (clocks && state.moves.length === 0) {
    clocks.lastTick = performance.now();
    startClockTicker();
  }

  state = next;
  if (options.remoteClocks && clocks) {
    clocks.w = options.remoteClocks.w;
    clocks.b = options.remoteClocks.b;
    clocks.lastTick = performance.now();
  }
  playMoveSound(state, move);

  if (
    gameConfig.mode === "local" &&
    prefs.autoFlip &&
    !isGameOver()
  ) {
    flipped = state.turn === COLORS.BLACK;
  }

  if (isGameOver()) {
    stopClockTicker();
  }

  checkAndHandleVictoryCards(prevTurn);

  if (gameConfig.mode === "p2p" && !fromRemote && p2p && p2p.isOpen()) {
    p2p.send({
      type: "move",
      uci: state.lastMove.uci,
      clocks: clocks ? { w: clocks.w, b: clocks.b } : null,
    });
  }

  persistGame();
  renderAll();
  maybeScheduleAI();
}

function handleHumanMove(move) {
  if (!isHumanTurn()) return;
  commitMove(move);
}

function getAIWorker() {
  if (aiWorker) return aiWorker;
  if (typeof Worker !== "function") return null;
  try {
    aiWorker = new Worker(new URL("./engine/ai-worker.js", import.meta.url), {
      type: "module",
    });
    return aiWorker;
  } catch {
    return null;
  }
}

function handleAIActionResult(action) {
  aiThinking = false;
  if (!action || isGameOver() || gameConfig.mode !== "ai") {
    renderAll();
    return;
  }

  if (action.kind === "card" && action.cardId) {
    try {
      const def = getCardDef(action.cardId);
      const next = playCard(
        state,
        state.turn,
        action.cardId,
        action.payload || {},
        toolRegistry
      );
      if (def?.rule?.type === "clock_bonus" && clocks) {
        clocks[state.turn] += (def.rule.seconds || 30) * 1000;
        clocks.lastTick = performance.now();
      }
      state = next;
      soundEngine.playPromote();
      if (def) {
        showToast(`KI spielt: ${def.icon} ${def.name}`);
        playCardFX(els.board.parentElement, def, {
          payload: action.payload || {},
          flipped,
          mutations: next.lastMove?.mutations,
          coinResult: next.lastMove?.coinResult,
        });
      }
      if (isGameOver()) stopClockTicker();
      checkAndHandleVictoryCards(state.lastMove?.color || null);
      persistGame();
      renderAll();
      // If it was a bonus card, it's still the AI's turn to move!
      if (!isGameOver() && state.turn !== gameConfig.humanColor) {
        maybeScheduleAI();
      }
      return;
    } catch {
      // Fallback to normal move if card failed
    }
  }

  if (action.move) {
    commitMove(action.move);
  } else {
    renderAll();
  }
}

function maybeScheduleAI() {
  clearTimeout(aiTimerId);
  if (gameConfig.mode !== "ai") return;
  if (isGameOver()) return;
  if (state.turn === gameConfig.humanColor) return;

  aiThinking = true;
  const reqId = ++aiRequestId;
  renderStatus();
  boardUI.setOptions({ interactive: false });

  const worker = getAIWorker();
  if (worker) {
    worker.onmessage = (event) => {
      const data = event.data || {};
      if (data.id !== aiRequestId || data.id !== reqId) return;
      if (data.error) {
        aiThinking = false;
        renderAll();
        return;
      }
      handleAIActionResult(data.action);
    };
    worker.onerror = () => {
      if (reqId !== aiRequestId) return;
      const fallback = chooseBestAction(state, gameConfig.difficulty, toolRegistry, {
        aiUseCards: gameConfig.aiUseCards !== false,
      });
      handleAIActionResult(fallback);
    };
    aiTimerId = setTimeout(() => {
      if (reqId !== aiRequestId || isGameOver()) return;
      worker.postMessage({
        id: reqId,
        state,
        difficulty: gameConfig.difficulty,
        aiUseCards: gameConfig.aiUseCards !== false,
      });
    }, 180);
    return;
  }

  aiTimerId = setTimeout(() => {
    if (reqId !== aiRequestId || isGameOver()) return;
    const action = chooseBestAction(state, gameConfig.difficulty, toolRegistry, {
      aiUseCards: gameConfig.aiUseCards !== false,
    });
    handleAIActionResult(action);
  }, 240);
}

function openPromotionModal(promoMoves) {
  const color = state.turn;
  els.promoGrid.innerHTML = "";
  for (const pieceType of PROMOTION_PIECES) {
    const match = promoMoves.find((m) => m.promotion === pieceType);
    if (!match) continue;
    const btn = document.createElement("button");
    btn.className = "promo-btn";
    btn.type = "button";
    btn.setAttribute("aria-label", `In ${pieceType.toUpperCase()} umwandeln`);
    btn.innerHTML = getPieceSVG(pieceType, color);
    btn.addEventListener("click", () => {
      els.modalPromo.classList.remove("open");
      commitMove(match);
    });
    els.promoGrid.appendChild(btn);
  }
  els.modalPromo.classList.add("open");
}

function renderClocks() {
  const topColor = flipped ? COLORS.WHITE : COLORS.BLACK;
  const bottomColor = flipped ? COLORS.BLACK : COLORS.WHITE;

  if (!clocks) {
    els.clockTop.hidden = true;
    els.clockBottom.hidden = true;
    return;
  }

  els.clockTop.hidden = false;
  els.clockBottom.hidden = false;
  els.clockTop.textContent = formatClock(clocks[topColor]);
  els.clockBottom.textContent = formatClock(clocks[bottomColor]);

  const active = !isGameOver() && state.moves.length > 0;
  els.clockTop.classList.toggle("running", active && state.turn === topColor);
  els.clockBottom.classList.toggle("running", active && state.turn === bottomColor);
  els.clockTop.classList.toggle("low", clocks[topColor] < 30000);
  els.clockBottom.classList.toggle("low", clocks[bottomColor] < 30000);
}

function renderCaptured(targetEl, capturedTypes, enemyColor, diffForThisPlayer) {
  const sorted = capturedTypes
    .slice()
    .sort((a, b) => (CAPTURE_ORDER[b] || 0) - (CAPTURE_ORDER[a] || 0));
  const glyphs = sorted
    .map((t) => PIECE_UNICODE[enemyColor + t] || "")
    .join("");
  const diffHtml =
    diffForThisPlayer > 0
      ? ` <span class="material-diff">+${diffForThisPlayer}</span>`
      : "";
  targetEl.innerHTML = glyphs + diffHtml;
}

function renderPlayerBars() {
  const topColor = flipped ? COLORS.WHITE : COLORS.BLACK;
  const bottomColor = flipped ? COLORS.BLACK : COLORS.WHITE;

  const getLabel = (color) => {
    const base = color === COLORS.WHITE ? "Weiß" : "Schwarz";
    if (gameConfig.mode === "ai") {
      if (color === gameConfig.humanColor) return `${base} (Du)`;
      const diffName =
        gameConfig.difficulty === "hard"
          ? "Schwer"
          : gameConfig.difficulty === "medium"
          ? "Mittel"
          : "Leicht";
      return `${base} (KI · ${diffName})`;
    }
    if (gameConfig.mode === "p2p") {
      return color === gameConfig.humanColor
        ? `${base} (Du)`
        : `${base} (Gegner · P2P)`;
    }
    return base;
  };

  els.nameTop.textContent = getLabel(topColor);
  els.nameBottom.textContent = getLabel(bottomColor);

  const topDot = els.playerTop.querySelector(".color-dot");
  const bottomDot = els.playerBottom.querySelector(".color-dot");
  topDot.className = `color-dot ${topColor}`;
  bottomDot.className = `color-dot ${bottomColor}`;

  els.playerTop.classList.toggle("active", !isGameOver() && state.turn === topColor);
  els.playerBottom.classList.toggle("active", !isGameOver() && state.turn === bottomColor);

  const adv = getMaterialAdvantage(state.board); // >0 means white ahead
  renderCaptured(
    els.capturedTop,
    state.captured[topColor],
    oppositeColor(topColor),
    topColor === COLORS.WHITE ? adv : -adv
  );
  renderCaptured(
    els.capturedBottom,
    state.captured[bottomColor],
    oppositeColor(bottomColor),
    bottomColor === COLORS.WHITE ? adv : -adv
  );

  renderClocks();
}

function renderMoveList() {
  const moves = state.moves;
  els.moveCount.textContent = `${moves.length} ${moves.length === 1 ? "Zug" : "Züge"}`;
  if (moves.length === 0) {
    els.moveList.innerHTML = `<div class="move-empty">Noch keine Züge gespielt.</div>`;
    return;
  }

  let html = "";
  for (let i = 0; i < moves.length; i += 2) {
    const moveNum = i / 2 + 1;
    const w = moves[i];
    const b = moves[i + 1];
    const wLatest = i === moves.length - 1 ? " latest" : "";
    const bLatest = i + 1 === moves.length - 1 ? " latest" : "";
    html += `<div class="move-num">${moveNum}.</div>`;
    html += `<div class="move-san${wLatest}">${w.san}</div>`;
    html += `<div class="move-san${bLatest}">${b ? b.san : ""}</div>`;
  }
  els.moveList.innerHTML = html;
  els.moveList.scrollTop = els.moveList.scrollHeight;
}

function renderStatus() {
  els.statusBanner.classList.remove("check", "gameover");
  els.statusSub.textContent = "";

  if (manualEnd) {
    els.statusText.textContent = manualEnd.label;
    els.statusBanner.classList.add("gameover");
    return;
  }

  const turnName = state.turn === COLORS.WHITE ? "Weiß" : "Schwarz";

  if (state.status === "checkmate") {
    const winnerName = state.winner === COLORS.WHITE ? "Weiß" : "Schwarz";
    els.statusText.textContent = `Schachmatt – ${winnerName} gewinnt!`;
    els.statusBanner.classList.add("gameover");
  } else if (state.status === "stalemate") {
    els.statusText.textContent = "Patt – Unentschieden!";
    els.statusBanner.classList.add("gameover");
  } else if (state.status === "draw_fifty") {
    els.statusText.textContent = "Remis (50-Züge-Regel)";
    els.statusBanner.classList.add("gameover");
  } else if (state.status === "draw_repetition") {
    els.statusText.textContent = "Remis (Dreifache Stellungswiederholung)";
    els.statusBanner.classList.add("gameover");
  } else if (state.status === "draw_insufficient") {
    els.statusText.textContent = "Remis (Ungenügendes Material)";
    els.statusBanner.classList.add("gameover");
  } else if (state.status === "check") {
    els.statusText.textContent = `Schach! ${turnName} ist am Zug`;
    els.statusBanner.classList.add("check");
  } else if (aiThinking) {
    els.statusText.textContent = "KI denkt nach…";
  } else if (gameConfig.mode === "p2p" && !p2pConnected) {
    els.statusText.textContent = "P2P getrennt";
    els.statusSub.textContent = "Neu verbinden über Online (P2P)";
  } else {
    els.statusText.textContent = `${turnName} ist am Zug`;
    if (gameConfig.mode === "p2p") {
      els.statusSub.textContent =
        state.turn === gameConfig.humanColor ? "Du bist dran" : "Warte auf Gegner…";
    } else if (state.moves.length === 0) {
      els.statusSub.textContent = "Klick oder Drag & Drop";
    }
  }
}

function openCardsOverlay() {
  els.cardsColumn.classList.add("as-overlay");
  els.cardsOverlayBackdrop.hidden = false;
  els.cardsOverlayHeader.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeCardsOverlay() {
  els.cardsColumn.classList.remove("as-overlay");
  els.cardsOverlayBackdrop.hidden = true;
  els.cardsOverlayHeader.hidden = true;
  document.body.style.overflow = "";
}

function updateCardsOverlayButton() {
  const myColor = getDisplayedHandColor();
  const myCards = state.tools?.[myColor] || [];
  const unused = myCards.filter((c) => !c.used);
  const readyCount = isHumanTurn() && !isGameOver()
    ? unused.filter((c) => getCardStatus(state, myColor, c.id).canUse).length
    : 0;
  const hasVictory = Boolean(gameConfig.victoryMode);

  if (myCards.length === 0 && !hasVictory) {
    els.btnCardsOverlay.hidden = true;
    return;
  }

  els.btnCardsOverlay.hidden = false;
  els.btnCardsOverlay.classList.toggle("has-ready", readyCount > 0);
  const parts = [];
  if (myCards.length > 0) {
    parts.push(
      readyCount > 0
        ? `🃏 Karten (${readyCount} bereit · ${unused.length})`
        : `🃏 Karten (${unused.length})`
    );
  }
  if (hasVictory) {
    parts.push(`🏆 ${state.victoryCards?.[myColor]?.length || 3} Ziele`);
  }
  els.cardsOverlayLabel.textContent = parts.join(" · ") || "🃏 Karten öffnen";
}

function cancelCardTargeting() {
  activeCardTarget = null;
  els.cardTargetBanner.hidden = true;
  boardUI.clearCardTargetMode();
  renderCardsPanel();
}

function getDisplayedHandColor() {
  if (gameConfig.mode === "ai" || gameConfig.mode === "p2p") {
    return gameConfig.humanColor;
  }
  return state.turn;
}

function renderCardsPanel() {
  const myColor = getDisplayedHandColor();
  const oppColor = oppositeColor(myColor);
  const myCards = state.tools?.[myColor] || [];
  const oppCards = state.tools?.[oppColor] || [];
  const oppLeft = oppCards.filter((c) => !c.used).length;
  els.opponentCardsCount.textContent = `Gegner: ${oppLeft}`;

  if (myCards.length === 0 && oppCards.length === 0) {
    els.cardsHand.innerHTML = `<div class="move-empty">Keine Karten im Klassik-Modus.</div>`;
    els.opponentCardsSection.hidden = true;
    updateCardsOverlayButton();
    return;
  }

  els.cardsHand.innerHTML = "";
  for (const entry of myCards) {
    const def = getCardDef(entry.id);
    if (!def) continue;
    const status = getCardStatus(state, myColor, entry.id);
    const canInteract =
      status.canUse &&
      isHumanTurn() &&
      !isGameOver();
    const isActiveTarget = activeCardTarget && activeCardTarget.cardId === entry.id;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `card-btn ${
      entry.used ? "used" : canInteract ? "ready" : "locked"
    }${
      def.category === "Crazy"
        ? " card-crazy"
        : def.category === "Secret"
        ? " card-secret"
        : ""
    }${isActiveTarget ? " active-target" : ""}`;
    btn.disabled = !canInteract && !isActiveTarget;
    btn.innerHTML = `
      <span class="card-icon" aria-hidden="true">${renderCardIcon(def.icon)}</span>
      <div class="card-body">
        <div class="card-top-row">
          <span class="card-name">${def.name}</span>
          <span class="card-status-tag">${entry.used ? "Benutzt" : status.reason}</span>
        </div>
        <div class="card-desc">${def.description}</div>
      </div>
    `;
    btn.addEventListener("click", () => {
      if (isActiveTarget) {
        cancelCardTargeting();
      } else {
        onCardClicked(entry.id);
      }
    });
    els.cardsHand.appendChild(btn);
  }

  updateCardsOverlayButton();

  // Optional open-hand view of opponent's normal & Crazy cards
  const showOpp = Boolean(gameConfig.revealOpponentCards) && oppCards.length > 0;
  els.opponentCardsSection.hidden = !showOpp;
  if (showOpp) {
    els.opponentCardsHand.innerHTML = "";
    for (const entry of oppCards) {
      const def = getCardDef(entry.id);
      if (!def) continue;
      const pill = document.createElement("span");
      pill.className = `opp-card-pill${
        def.category === "Crazy"
          ? " card-crazy"
          : def.category === "Secret"
          ? " card-secret"
          : ""
      }${entry.used ? " used" : ""}`;
      pill.title = def.description;
      pill.innerHTML = `${renderCardIcon(def.icon)} ${def.name}`;
      els.opponentCardsHand.appendChild(pill);
    }
  }
}

function executeCardPlay(cardId, payload = {}, options = {}) {
  const fromRemote = options.fromRemote === true;
  const color = fromRemote ? oppositeColor(gameConfig.humanColor) : getDisplayedHandColor();
  try {
    const def = getCardDef(cardId);
    const next = playCard(state, color, cardId, payload, toolRegistry);
    if (def?.rule?.type === "clock_bonus" && clocks) {
      clocks[color] += (def.rule.seconds || 30) * 1000;
      clocks.lastTick = performance.now();
    }
    closeCardsOverlay();
    cancelCardTargeting();
    state = next;
    soundEngine.playPromote();
    if (def) {
      playCardFX(els.board.parentElement, def, {
        payload,
        flipped,
        mutations: next.lastMove?.mutations,
        coinResult: next.lastMove?.coinResult,
      });
    }
    if (isGameOver()) stopClockTicker();
    checkAndHandleVictoryCards(color);
    if (gameConfig.mode === "p2p" && !fromRemote && p2p && p2p.isOpen()) {
      const syncPayload = { ...payload };
      if (next.lastMove?.mutations) syncPayload.mutations = next.lastMove.mutations;
      if (next.lastMove?.coinResult) syncPayload.coinResult = next.lastMove.coinResult;
      p2p.send({ type: "card", cardId, payload: syncPayload });
    }
    persistGame();
    renderAll();
    maybeScheduleAI();
  } catch (err) {
    showToast(err.message || "Karte konnte nicht gespielt werden");
  }
}

function onCardClicked(cardId) {
  if (!isHumanTurn()) return;
  const myColor = getDisplayedHandColor();
  const def = getCardDef(cardId);
  if (!def) return;

  if (def.targetMode === "none") {
    closeCardsOverlay();
    pendingConfirmCardId = cardId;
    els.cardConfirmTitle.innerHTML = `${renderCardIcon(def.icon)} ${def.name} wirklich benutzen?`;
    els.cardConfirmType.textContent =
      def.kind === "move"
        ? "Zug-Karte · beendet deinen Zug"
        : "Bonus-Karte · du bleibst dran";
    els.cardConfirmDesc.textContent = def.description;
    els.modalCardConfirm.classList.add("open");
    return;
  }

  const targets = getValidCardTargets(state, myColor, cardId);
  if (targets.length === 0) {
    showToast("Kein gültiges Ziel verfügbar");
    return;
  }

  activeCardTarget = { cardId, firstSq: -1 };
  closeCardsOverlay();
  els.cardTargetText.textContent =
    def.targetMode === "two_own_pieces"
      ? `${def.name}: 1. Figur wählen`
      : `${def.name}: Ziel auf dem Brett wählen`;
  els.cardTargetBanner.hidden = false;

  boardUI.setCardTargetMode({
    squares: targets,
    selectedFirstSq: -1,
    onSelectSquare: (sq) => handleCardTargetSquare(cardId, sq),
  });
  renderCardsPanel();
}

function handleCardTargetSquare(cardId, sq) {
  const def = getCardDef(cardId);
  const myColor = getDisplayedHandColor();
  if (!def || !activeCardTarget) return;

  if (def.targetMode === "single_square") {
    executeCardPlay(cardId, { sq });
    return;
  }

  if (def.targetMode === "two_own_pieces") {
    if (activeCardTarget.firstSq === -1) {
      const secondTargets = getValidCardTargets(state, myColor, cardId, sq);
      if (secondTargets.length === 0) {
        showToast("Für diese Figur gibt es keinen gültigen Tauschpartner");
        return;
      }
      activeCardTarget.firstSq = sq;
      els.cardTargetText.textContent = `${def.name}: 2. Figur wählen`;
      boardUI.setCardTargetMode({
        squares: secondTargets,
        selectedFirstSq: sq,
        onSelectSquare: (sq2) => handleCardTargetSquare(cardId, sq2),
      });
    } else {
      const sq1 = activeCardTarget.firstSq;
      executeCardPlay(cardId, { sq1, sq2: sq });
    }
  }
}

function openDeckPicker({ count, label, onlyCategory = null, excludeCrazy = false, dealOptions = {}, onComplete }) {
  deckPickerSession = {
    count,
    label,
    selectedIds: [],
    category: onlyCategory || "Alle",
    onlyCategory,
    excludeCrazy,
    dealOptions,
    query: "",
    onComplete,
  };
  els.deckTitle.textContent = label;
  els.deckSearch.value = "";
  renderDeckFilters();
  renderDeckPicker();
  els.modalDeck.classList.add("open");
}

function renderDeckFilters() {
  if (!deckPickerSession) return;
  els.deckFilters.innerHTML = "";
  if (deckPickerSession.onlyCategory) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `filter-chip active${deckPickerSession.onlyCategory === "Crazy" ? " chip-crazy" : ""}`;
    chip.textContent = deckPickerSession.onlyCategory;
    els.deckFilters.appendChild(chip);
    return;
  }
  for (const cat of CARD_CATEGORIES) {
    if (deckPickerSession.excludeCrazy && cat === "Crazy") continue;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `filter-chip${cat === "Crazy" ? " chip-crazy" : ""}${deckPickerSession.category === cat ? " active" : ""}`;
    chip.textContent = cat;
    chip.addEventListener("click", () => {
      deckPickerSession.category = cat;
      renderDeckFilters();
      renderDeckPicker();
    });
    els.deckFilters.appendChild(chip);
  }
}

function renderDeckPicker() {
  if (!deckPickerSession) return;
  const { count, selectedIds, category, onlyCategory, excludeCrazy, query } = deckPickerSession;
  const q = query.trim().toLowerCase();
  const basePool = CARD_POOL.filter((c) => {
    if (c.category === "Secret") return false;
    if (onlyCategory) return c.category === onlyCategory;
    if (excludeCrazy && c.category === "Crazy") return false;
    return true;
  });
  const filtered = basePool.filter((c) => {
    if (!onlyCategory && category !== "Alle" && c.category !== category) return false;
    if (q) {
      const hay = `${c.name} ${c.description} ${c.conditionText} ${c.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  els.deckProgress.textContent = `${selectedIds.length} / ${count}`;
  els.deckPoolInfo.textContent = `${filtered.length} von ${basePool.length} Karten`;
  els.btnDeckConfirm.disabled = selectedIds.length !== count;

  els.deckGrid.innerHTML = "";
  for (const card of filtered) {
    const isSel = selectedIds.includes(card.id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `deck-card${card.category === "Crazy" ? " card-crazy" : ""}${isSel ? " selected" : ""}`;
    btn.innerHTML = `
      <div class="deck-card-head"><span>${renderCardIcon(card.icon)}</span><span>${card.name}</span></div>
      <div class="deck-card-cond">${card.category} · ${card.conditionText}</div>
      <div class="deck-card-desc">${card.description}</div>
    `;
    btn.addEventListener("click", () => {
      if (isSel) {
        deckPickerSession.selectedIds = selectedIds.filter((id) => id !== card.id);
      } else if (selectedIds.length < count) {
        deckPickerSession.selectedIds = [...selectedIds, card.id];
      }
      renderDeckPicker();
    });
    els.deckGrid.appendChild(btn);
  }
}

function renderAll() {
  const modeText =
    gameConfig.mode === "ai"
      ? `KI (${
          gameConfig.difficulty === "hard"
            ? "Schwer"
            : gameConfig.difficulty === "medium"
            ? "Mittel"
            : "Leicht"
        })`
      : gameConfig.mode === "p2p"
      ? p2pConnected
        ? "Online (P2P)"
        : "P2P getrennt"
      : "Lokal (2 Spieler)";
  els.modeLabel.textContent = modeText;

  els.crazyPill.hidden = !gameConfig.crazyMode;
  els.p2pPill.hidden = gameConfig.mode !== "p2p";
  els.p2pPill.textContent = p2pConnected ? "P2P verbunden" : "P2P getrennt";
  els.p2pPill.classList.toggle("offline", gameConfig.mode === "p2p" && !p2pConnected);
  els.btnP2PDisconnect.hidden = !p2pConnected && (!p2p || p2p.state === "idle");

  const legal = isGameOver() ? [] : generateLegalMoves(state, toolRegistry);
  boardUI.setOptions({
    flipped,
    showCoordinates: prefs.coordinates,
    interactive: isHumanTurn(),
  });
  boardUI.render(state, legal);

  renderPlayerBars();
  renderMoveList();
  renderStatus();
  renderCardsPanel();
  renderVictoryPanel();

  els.btnUndo.disabled =
    gameConfig.mode === "p2p" || state.history.length === 0 || aiThinking;
  els.btnDraw.disabled =
    isGameOver() || (gameConfig.mode === "p2p" && !p2pConnected);
  els.btnResign.disabled =
    isGameOver() || (gameConfig.mode === "p2p" && !p2pConnected);
  els.btnRematch.hidden = !(
    gameConfig.mode === "p2p" &&
    p2pConnected &&
    isGameOver()
  );
  els.btnFen.disabled = gameConfig.mode === "p2p";
}

function applyPieceColors() {
  const root = document.documentElement.style;
  const preset = PIECE_PRESETS[prefs.pieceStyle];
  document.documentElement.setAttribute("data-piece-style", prefs.pieceStyle || "classic");
  const palW = computePiecePalette(prefs.pieceColorW || "#f8fafc");
  const palB = computePiecePalette(prefs.pieceColorB || "#1e293b");
  root.setProperty("--piece-w-fill", preset?.fillW || palW.fill);
  root.setProperty("--piece-w-stroke", preset?.strokeW || palW.stroke);
  root.setProperty("--piece-w-detail", preset?.detailW || palW.detail);
  root.setProperty("--piece-w-dot", palW.fill);
  root.setProperty("--piece-b-fill", preset?.fillB || palB.fill);
  root.setProperty("--piece-b-stroke", preset?.strokeB || palB.stroke);
  root.setProperty("--piece-b-detail", preset?.detailB || palB.detail);
  root.setProperty("--piece-b-dot", palB.fill);
}

function applyPrefsToUI() {
  document.documentElement.setAttribute("data-theme", prefs.theme);
  applyPieceColors();
  soundEngine.enabled = prefs.sound;
  els.selectTheme.value = prefs.theme;
  els.selectSound.value = prefs.sound ? "on" : "off";
  els.selectPieceStyle.value = prefs.pieceStyle || "classic";
  els.colorPieceW.value = prefs.pieceColorW || "#f8fafc";
  els.colorPieceB.value = prefs.pieceColorB || "#1e293b";
  els.checkCoords.checked = prefs.coordinates;
  els.checkAutoflip.checked = prefs.autoFlip;
}

function setP2PModalStatus(text, kind = "") {
  els.p2pModalStatus.textContent = text;
  els.p2pModalStatus.className = `p2p-status${kind ? " " + kind : ""}`;
}

function setP2PTab(tab) {
  const isHost = tab === "host";
  els.tabP2PHost.classList.toggle("active", isHost);
  els.tabP2PJoin.classList.toggle("active", !isHost);
  els.tabP2PHost.setAttribute("aria-selected", String(isHost));
  els.tabP2PJoin.setAttribute("aria-selected", String(!isHost));
  els.paneP2PHost.hidden = !isHost;
  els.paneP2PJoin.hidden = isHost;
}

function clearPendingRequest() {
  p2pPendingRequest = null;
  els.p2pRequestBar.hidden = true;
}

function showPendingRequest(kind, text) {
  p2pPendingRequest = kind;
  els.p2pRequestText.textContent = text;
  els.p2pRequestBar.hidden = false;
}

function disconnectP2P(silent = false) {
  clearPendingRequest();
  p2pConnected = false;
  p2pRole = null;
  if (p2p) {
    p2p.close();
    p2p = null;
  }
  if (!silent) {
    showToast("P2P-Verbindung getrennt");
  }
}

function ensureP2PConnection() {
  if (p2p) p2p.close();
  p2p = new P2PConnection({
    onStateChange: (nextState) => handleP2PStateChange(nextState),
    onMessage: (msg) => handleP2PMessage(msg),
    onError: (err) => {
      setP2PModalStatus(err.message || "Verbindungsfehler", "error");
    },
  });
  return p2p;
}

function startP2PMatch({
  hostColor,
  timeControlKey,
  isHost,
  fen = INITIAL_FEN,
  cardDifficulty = "normal",
  cardSelection = "random",
  crazyMode = false,
  victoryMode = false,
  victoryShared = false,
  revealOpponentCards = false,
  whiteDeck = [],
  blackDeck = [],
  whiteVictory = [],
  blackVictory = [],
}) {
  const localColor = isHost ? hostColor : oppositeColor(hostColor);
  cancelCardTargeting();
  clearPendingRequest();
  clearTimeout(aiTimerId);
  aiThinking = false;
  manualEnd = null;
  initialFen = fen;
  state = loadFEN(fen);
  state.hasClock = hasClockForTimeControl(timeControlKey);
  state = assignDecks(state, whiteDeck, blackDeck);
  if (victoryMode) {
    state = assignVictoryCards(state, whiteVictory, blackVictory);
  }
  const st = evaluateGameStatus(state, toolRegistry);
  state.status = st.status;
  state.winner = st.winner;
  gameConfig = {
    mode: "p2p",
    difficulty: gameConfig.difficulty,
    humanColor: localColor,
    aiUseCards: gameConfig.aiUseCards !== false,
    timeControlKey,
    cardDifficulty,
    cardSelection,
    crazyMode,
    victoryMode,
    victoryShared,
    revealOpponentCards,
  };
  flipped = localColor === COLORS.BLACK;
  initClocks(timeControlKey);
  boardUI.clearSelection();
  persistGame();
  renderAll();
}

function handleP2PStateChange(nextState) {
  if (nextState === "gathering") {
    setP2PModalStatus("Netzwerk-Adresse (ICE) wird ermittelt…");
  } else if (nextState === "waiting_answer") {
    setP2PModalStatus("Code bereit! Sende ihn an deinen Mitspieler und füge seinen Antwort-Code ein.");
  } else if (nextState === "connecting") {
    setP2PModalStatus("Stelle direkte Peer-to-Peer-Verbindung her…");
  } else if (nextState === "connected") {
    p2pConnected = true;
    setP2PModalStatus("Verbunden! Spiel startet…", "connected");
    if (p2pRole === "host") {
      const hostColor = p2pHostSetup.hostColor;
      const timeControlKey = p2pHostSetup.timeControlKey;
      const cardDifficulty = p2pHostSetup.cardDifficulty || "normal";
      const cardSelection = p2pHostSetup.cardSelection || "random";
      const crazyMode = Boolean(p2pHostSetup.crazyMode);
      const victoryMode = Boolean(p2pHostSetup.victoryMode);
      const victoryShared = Boolean(p2pHostSetup.victoryShared);
      const revealOpponentCards = Boolean(p2pHostSetup.revealOpponentCards);
      const count = getCardCountForDifficulty(cardDifficulty);
      const allowSecret = cardSelection === "random" && !revealOpponentCards;
      const dealOpts = { allowSecret, hasClock: hasClockForTimeControl(timeControlKey), opponentHasCards: true };
      const whiteDeck =
        cardSelection === "random"
          ? dealDeckForConfig(cardDifficulty, crazyMode, dealOpts)
          : [];
      const blackDeck =
        cardSelection === "random"
          ? dealDeckForConfig(cardDifficulty, crazyMode, dealOpts)
          : [];
      const sharedVictory = victoryMode && victoryShared ? dealVictoryCards(3) : [];
      const whiteVictory = victoryMode ? (victoryShared ? sharedVictory : dealVictoryCards(3)) : [];
      const blackVictory = victoryMode ? (victoryShared ? sharedVictory : dealVictoryCards(3)) : [];
      p2p.send({
        type: "sync",
        fen: INITIAL_FEN,
        hostColor,
        timeControlKey,
        cardDifficulty,
        cardSelection,
        crazyMode,
        victoryMode,
        victoryShared,
        revealOpponentCards,
        whiteDeck,
        blackDeck,
        whiteVictory,
        blackVictory,
      });
      startP2PMatch({
        hostColor,
        timeControlKey,
        isHost: true,
        cardDifficulty,
        cardSelection,
        crazyMode,
        victoryMode,
        victoryShared,
        revealOpponentCards,
        whiteDeck,
        blackDeck,
        whiteVictory,
        blackVictory,
      });
      els.modalP2P.classList.remove("open");
      if ((count > 0 || crazyMode) && cardSelection === "pick") {
        pickPlayerDeck(count, crazyMode, `Deine Spezial-Karten wählen`, (picked) => {
          const w = hostColor === COLORS.WHITE ? picked : state.tools.w.map((c) => c.id);
          const b = hostColor === COLORS.BLACK ? picked : state.tools.b.map((c) => c.id);
          state = assignDecks(state, w, b);
          p2p.send({ type: "deck_ready", color: hostColor, cards: picked });
          renderAll();
        }, { hasClock: hasClockForTimeControl(timeControlKey), opponentHasCards: true });
      }
      showToast("P2P verbunden!");
    }
    renderAll();
  } else if (nextState === "disconnected") {
    const wasConnected = p2pConnected;
    p2pConnected = false;
    clearPendingRequest();
    setP2PModalStatus("Verbindung getrennt.", "error");
    if (wasConnected) {
      showToast("P2P-Verbindung getrennt");
    }
    renderAll();
  }
}

function handleP2PMessage(msg) {
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "sync") {
    const cardDifficulty = msg.cardDifficulty || "normal";
    const cardSelection = msg.cardSelection || "random";
    const crazyMode = Boolean(msg.crazyMode);
    const victoryMode = Boolean(msg.victoryMode);
    const victoryShared = Boolean(msg.victoryShared);
    const revealOpponentCards = Boolean(msg.revealOpponentCards);
    const hostColor = msg.hostColor || COLORS.WHITE;
    const count = getCardCountForDifficulty(cardDifficulty);
    startP2PMatch({
      hostColor,
      timeControlKey: msg.timeControlKey || "none",
      isHost: false,
      fen: msg.fen || INITIAL_FEN,
      cardDifficulty,
      cardSelection,
      crazyMode,
      victoryMode,
      victoryShared,
      revealOpponentCards,
      whiteDeck: msg.whiteDeck || [],
      blackDeck: msg.blackDeck || [],
      whiteVictory: msg.whiteVictory || [],
      blackVictory: msg.blackVictory || [],
    });
    els.modalP2P.classList.remove("open");
    if ((count > 0 || crazyMode) && cardSelection === "pick") {
      const myColor = oppositeColor(hostColor);
      pickPlayerDeck(count, crazyMode, `Deine Spezial-Karten wählen`, (picked) => {
        const w = myColor === COLORS.WHITE ? picked : state.tools.w.map((c) => c.id);
        const b = myColor === COLORS.BLACK ? picked : state.tools.b.map((c) => c.id);
        state = assignDecks(state, w, b);
        p2p.send({ type: "deck_ready", color: myColor, cards: picked });
        renderAll();
      }, { hasClock: hasClockForTimeControl(msg.timeControlKey || "none"), opponentHasCards: true });
    }
    showToast("P2P verbunden!");
  } else if (msg.type === "deck_ready" && Array.isArray(msg.cards)) {
    const oppColor = oppositeColor(gameConfig.humanColor);
    const w = oppColor === COLORS.WHITE ? msg.cards : state.tools.w.map((c) => c.id);
    const b = oppColor === COLORS.BLACK ? msg.cards : state.tools.b.map((c) => c.id);
    state = assignDecks(state, w, b);
    renderAll();
    showToast("Gegner hat Karten gewählt");
  } else if (msg.type === "card" && typeof msg.cardId === "string") {
    if (gameConfig.mode !== "p2p" || isGameOver()) return;
    executeCardPlay(msg.cardId, msg.payload || {}, { fromRemote: true });
  } else if (msg.type === "move" && typeof msg.uci === "string") {
    if (gameConfig.mode !== "p2p" || isGameOver()) return;
    const from = algToSq(msg.uci.slice(0, 2));
    const to = algToSq(msg.uci.slice(2, 4));
    const promo = msg.uci.length === 5 ? msg.uci[4] : null;
    const legal = findLegalMove(state, from, to, promo, toolRegistry);
    if (!legal) {
      showToast("Ungültiger Zug vom Gegner empfangen");
      return;
    }
    commitMove(legal, { fromRemote: true, remoteClocks: msg.clocks || null });
  } else if (msg.type === "draw_offer") {
    if (!isGameOver()) {
      showPendingRequest("draw", "Dein Gegner bietet Remis an.");
    }
  } else if (msg.type === "draw_accept") {
    clearPendingRequest();
    manualEnd = { status: "draw_agreed", winner: null, label: "Remis vereinbart" };
    stopClockTicker();
    soundEngine.playGameOver();
    renderAll();
  } else if (msg.type === "draw_decline") {
    showToast("Remis-Angebot abgelehnt");
  } else if (msg.type === "resign") {
    clearPendingRequest();
    const winner = gameConfig.humanColor;
    const winnerName = winner === COLORS.WHITE ? "Weiß" : "Schwarz";
    manualEnd = {
      status: "resign",
      winner,
      label: `Gegner hat aufgegeben – ${winnerName} gewinnt!`,
    };
    stopClockTicker();
    soundEngine.playGameOver();
    renderAll();
  } else if (msg.type === "rematch_request") {
    showPendingRequest("rematch", "Dein Gegner möchte eine Revanche!");
  } else if (msg.type === "rematch_accept") {
    clearPendingRequest();
    const nextHostColor =
      p2pRole === "host"
        ? oppositeColor(gameConfig.humanColor)
        : gameConfig.humanColor;
    startP2PMatch({
      hostColor: nextHostColor,
      timeControlKey: gameConfig.timeControlKey,
      isHost: p2pRole === "host",
    });
    showToast("Revanche gestartet – Farben getauscht!");
  }
}

function pickPlayerDeck(count, crazyMode, titlePrefix, onDone, dealOptions = {}) {
  const afterNormal = (normalIds) => {
    if (crazyMode) {
      openDeckPicker({
        count: 1,
        onlyCategory: "Crazy",
        dealOptions,
        label: `🌈 ${titlePrefix}: 1 Crazy-Karte`,
        onComplete: (crazyIds) => onDone([...normalIds, ...crazyIds]),
      });
    } else {
      onDone(normalIds);
    }
  };

  if (count > 0) {
    openDeckPicker({
      count,
      excludeCrazy: true,
      dealOptions,
      label: `${titlePrefix}: Wähle ${count} Karten`,
      onComplete: afterNormal,
    });
  } else {
    afterNormal([]);
  }
}

function startNewGame({
  mode,
  difficulty,
  humanColor,
  aiUseCards = true,
  timeControlKey,
  cardDifficulty = "normal",
  cardSelection = "random",
  crazyMode = false,
  victoryMode = false,
  victoryShared = false,
  revealOpponentCards = false,
  whiteDeck = null,
  blackDeck = null,
  fen = INITIAL_FEN,
}) {
  if (mode !== "p2p" && (p2p || p2pConnected)) {
    disconnectP2P(true);
  }
  cancelCardTargeting();
  clearPendingRequest();
  clearTimeout(aiTimerId);
  aiRequestId++;
  aiThinking = false;
  manualEnd = null;
  initialFen = fen;
  state = loadFEN(fen);

  const hasClock = hasClockForTimeControl(timeControlKey);
  state.hasClock = hasClock;
  const allowSecret = cardSelection === "random" && !revealOpponentCards;
  const wIds = whiteDeck ?? dealDeckForConfig(cardDifficulty, crazyMode, {
    allowSecret,
    hasClock,
    opponentHasCards: !(mode === "ai" && humanColor === COLORS.WHITE && !aiUseCards),
  });
  const bIds = blackDeck ?? dealDeckForConfig(cardDifficulty, crazyMode, {
    allowSecret,
    hasClock,
    opponentHasCards: !(mode === "ai" && humanColor === COLORS.BLACK && !aiUseCards),
  });
  state = assignDecks(state, wIds, bIds);
  if (victoryMode) {
    if (victoryShared) {
      const shared = dealVictoryCards(3);
      state = assignVictoryCards(state, shared, shared);
    } else {
      state = assignVictoryCards(state, dealVictoryCards(3), dealVictoryCards(3));
    }
  }

  const st = evaluateGameStatus(state, toolRegistry);
  state.status = st.status;
  state.winner = st.winner;
  gameConfig = {
    mode,
    difficulty,
    humanColor,
    aiUseCards,
    timeControlKey,
    cardDifficulty,
    cardSelection,
    crazyMode,
    victoryMode,
    victoryShared,
    revealOpponentCards,
  };
  flipped = mode === "ai" && humanColor === COLORS.BLACK;
  initClocks(timeControlKey);
  boardUI.clearSelection();
  persistGame();
  renderAll();
  maybeScheduleAI();
}

function bindControls() {
  els.btnNewGame.addEventListener("click", () => {
    els.newMode.value = gameConfig.mode === "p2p" ? "local" : gameConfig.mode;
    els.newDifficulty.value = gameConfig.difficulty;
    els.newColor.value = gameConfig.humanColor;
    els.newAiCards.checked = gameConfig.aiUseCards !== false;
    els.newTime.value = gameConfig.timeControlKey;
    els.newCardsDiff.value = gameConfig.cardDifficulty || "normal";
    els.newCardsPick.value = gameConfig.cardSelection || "random";
    els.newCrazyMode.checked = Boolean(gameConfig.crazyMode);
    els.newVictoryMode.checked = Boolean(gameConfig.victoryMode);
    els.newVictoryShared.value = gameConfig.victoryShared ? "same" : "different";
    els.newVictoryOptions.hidden = !els.newVictoryMode.checked;
    els.newRevealCards.checked = Boolean(gameConfig.revealOpponentCards);
    els.aiOptions.hidden = els.newMode.value !== "ai";
    els.modalNew.classList.add("open");
  });

  els.newMode.addEventListener("change", () => {
    els.aiOptions.hidden = els.newMode.value !== "ai";
  });

  els.newVictoryMode.addEventListener("change", () => {
    els.newVictoryOptions.hidden = !els.newVictoryMode.checked;
  });

  els.p2pHostVictoryMode.addEventListener("change", () => {
    els.p2pVictoryOptions.hidden = !els.p2pHostVictoryMode.checked;
  });

  els.btnNewCancel.addEventListener("click", () => {
    els.modalNew.classList.remove("open");
  });

  els.btnNewConfirm.addEventListener("click", () => {
    els.modalNew.classList.remove("open");
    const cfg = {
      mode: els.newMode.value,
      difficulty: els.newDifficulty.value,
      humanColor: els.newColor.value,
      aiUseCards: els.newAiCards.checked,
      timeControlKey: els.newTime.value,
      cardDifficulty: els.newCardsDiff.value,
      cardSelection: els.newCardsPick.value,
      crazyMode: els.newCrazyMode.checked,
      victoryMode: els.newVictoryMode.checked,
      victoryShared: els.newVictoryShared.value === "same",
      revealOpponentCards: els.newRevealCards.checked,
    };
    const count = getCardCountForDifficulty(cfg.cardDifficulty);
    if ((count > 0 || cfg.crazyMode) && cfg.cardSelection === "pick") {
      const hasClock = hasClockForTimeControl(cfg.timeControlKey);
      if (cfg.mode === "ai") {
        pickPlayerDeck(count, cfg.crazyMode, "Du", (picked) => {
          const aiDeck = dealDeckForConfig(cfg.cardDifficulty, cfg.crazyMode, {
            hasClock,
            opponentHasCards: true,
          });
          startNewGame({
            ...cfg,
            whiteDeck: cfg.humanColor === COLORS.WHITE ? picked : aiDeck,
            blackDeck: cfg.humanColor === COLORS.BLACK ? picked : aiDeck,
          });
          showToast("Neues Spiel gestartet");
        }, { hasClock, opponentHasCards: cfg.aiUseCards });
      } else {
        pickPlayerDeck(count, cfg.crazyMode, "Weiß", (whiteDeck) => {
          pickPlayerDeck(count, cfg.crazyMode, "Schwarz", (blackDeck) => {
            startNewGame({ ...cfg, whiteDeck, blackDeck });
            showToast("Neues Spiel gestartet");
          }, { hasClock, opponentHasCards: true });
        }, { hasClock, opponentHasCards: true });
      }
      return;
    }
    startNewGame(cfg);
    showToast("Neues Spiel gestartet");
  });

  els.btnCardCancel.addEventListener("click", () => cancelCardTargeting());

  els.deckSearch.addEventListener("input", () => {
    if (!deckPickerSession) return;
    deckPickerSession.query = els.deckSearch.value;
    renderDeckPicker();
  });

  els.btnDeckCancel.addEventListener("click", () => {
    deckPickerSession = null;
    els.modalDeck.classList.remove("open");
  });

  els.modalDeck.addEventListener("click", (e) => {
    if (e.target === els.modalDeck) {
      deckPickerSession = null;
      els.modalDeck.classList.remove("open");
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.cardsColumn.classList.contains("as-overlay")) {
      closeCardsOverlay();
    }
    if (e.key === "Escape" && els.modalDeck.classList.contains("open")) {
      deckPickerSession = null;
      els.modalDeck.classList.remove("open");
    }
    if (e.key === "Escape" && els.modalCatalog.classList.contains("open")) {
      els.modalCatalog.classList.remove("open");
    }
    if (e.key === "Escape" && els.modalCardConfirm.classList.contains("open")) {
      closeCardConfirmModal();
    }
  });

  els.btnCardsOverlay.addEventListener("click", () => openCardsOverlay());
  els.btnCardsOverlayClose.addEventListener("click", () => closeCardsOverlay());
  els.cardsOverlayBackdrop.addEventListener("click", () => closeCardsOverlay());

  // All Cards Catalog Modal (read-only)
  const CATALOG_CATEGORIES = [
    "Alle",
    "Gewinnkarten",
    "Secret",
    ...CARD_CATEGORIES.filter((c) => c !== "Alle"),
  ];
  let catalogCategory = "Alle";
  let catalogQuery = "";

  function getActiveRevealedSecretIds() {
    const ids = new Set();
    const myColor = getDisplayedHandColor();
    for (const c of state.tools?.[myColor] || []) {
      if (getCardDef(c.id)?.category === "Secret") ids.add(c.id);
    }
    if (gameConfig.revealOpponentCards) {
      const oppColor = oppositeColor(myColor);
      for (const c of state.tools?.[oppColor] || []) {
        if (getCardDef(c.id)?.category === "Secret") ids.add(c.id);
      }
    }
    return ids;
  }

  function renderCatalogFilters() {
    els.catalogFilters.innerHTML = "";
    for (const cat of CATALOG_CATEGORIES) {
      const chip = document.createElement("button");
      chip.type = "button";
      const extraCls =
        cat === "Crazy"
          ? " chip-crazy"
          : cat === "Gewinnkarten"
          ? " chip-victory"
          : cat === "Secret"
          ? " chip-secret"
          : "";
      chip.className = `filter-chip${extraCls}${catalogCategory === cat ? " active" : ""}`;
      chip.textContent = cat === "Secret" ? "🔒 Secret" : cat;
      chip.addEventListener("click", () => {
        catalogCategory = cat;
        renderCatalogFilters();
        renderCatalogGrid();
      });
      els.catalogFilters.appendChild(chip);
    }
  }

  function renderCatalogGrid() {
    const q = catalogQuery.trim().toLowerCase();
    const revealedSecrets = getActiveRevealedSecretIds();
    const allItems = [
      ...CARD_POOL.map((c) => {
        const isSecret = c.category === "Secret";
        const isHiddenSecret = isSecret && !revealedSecrets.has(c.id);
        return { ...c, isVictory: false, isSecret, isHiddenSecret };
      }),
      ...VICTORY_CARD_POOL.map((v) => ({
        id: v.id,
        name: v.name,
        icon: v.icon,
        category: "Gewinnkarten",
        conditionText: "Alternatives Siegziel",
        description: v.description,
        isVictory: true,
        isSecret: false,
        isHiddenSecret: false,
      })),
    ];

    const filtered = allItems.filter((item) => {
      if (catalogCategory !== "Alle" && item.category !== catalogCategory) return false;
      if (q) {
        const hay = item.isHiddenSecret
          ? "secret ??? geheim"
          : `${item.name} ${item.description} ${item.conditionText} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    els.catalogCount.textContent = `${allItems.length} Karten`;
    els.catalogPoolInfo.textContent = `${filtered.length} von ${allItems.length} Karten`;
    els.catalogGrid.innerHTML = "";

    for (const item of filtered) {
      const el = document.createElement("div");
      const cls = item.isVictory
        ? "deck-card card-victory"
        : item.isHiddenSecret
        ? "deck-card card-secret secret-hidden"
        : item.isSecret
        ? "deck-card card-secret secret-revealed"
        : item.category === "Crazy"
        ? "deck-card card-crazy"
        : "deck-card";
      el.className = cls;
      if (item.isHiddenSecret) {
        el.innerHTML = `
          <div class="deck-card-head"><span>❓</span><span>???</span></div>
          <div class="deck-card-cond">Secret · ???</div>
          <div class="deck-card-desc">Geheime Karte – nur per Zufallswahl bei verdeckten Karten auffindbar (1 % Chance).</div>
        `;
      } else {
        el.innerHTML = `
          <div class="deck-card-head"><span>${renderCardIcon(item.icon)}</span><span>${item.name}</span></div>
          <div class="deck-card-cond">${item.category} · ${item.conditionText}</div>
          <div class="deck-card-desc">${item.description}</div>
        `;
      }
      els.catalogGrid.appendChild(el);
    }
  }

  els.btnAllCards.addEventListener("click", () => {
    catalogCategory = "Alle";
    catalogQuery = "";
    els.catalogSearch.value = "";
    renderCatalogFilters();
    renderCatalogGrid();
    els.modalCatalog.classList.add("open");
  });

  els.catalogSearch.addEventListener("input", () => {
    catalogQuery = els.catalogSearch.value;
    renderCatalogGrid();
  });

  els.btnCatalogClose.addEventListener("click", () => {
    els.modalCatalog.classList.remove("open");
  });

  els.modalCatalog.addEventListener("click", (e) => {
    if (e.target === els.modalCatalog) els.modalCatalog.classList.remove("open");
  });

  function closeCardConfirmModal() {
    pendingConfirmCardId = null;
    els.modalCardConfirm.classList.remove("open");
  }

  els.btnCardConfirmCancel.addEventListener("click", closeCardConfirmModal);
  els.modalCardConfirm.addEventListener("click", (e) => {
    if (e.target === els.modalCardConfirm) closeCardConfirmModal();
  });
  els.btnCardConfirmOk.addEventListener("click", () => {
    const id = pendingConfirmCardId;
    closeCardConfirmModal();
    if (id) executeCardPlay(id, {});
  });

  els.btnDeckRandom.addEventListener("click", () => {
    if (!deckPickerSession) return;
    deckPickerSession.selectedIds = dealRandomCards(deckPickerSession.count, [], {
      includeCrazy: Boolean(deckPickerSession.onlyCategory === "Crazy"),
      onlyCategory: deckPickerSession.onlyCategory || null,
      ...(deckPickerSession.dealOptions || {}),
    });
    renderDeckPicker();
  });

  els.btnDeckConfirm.addEventListener("click", () => {
    if (!deckPickerSession || deckPickerSession.selectedIds.length !== deckPickerSession.count) {
      return;
    }
    const done = deckPickerSession.onComplete;
    const picked = deckPickerSession.selectedIds.slice();
    deckPickerSession = null;
    els.modalDeck.classList.remove("open");
    if (typeof done === "function") done(picked);
  });

  els.btnUndo.addEventListener("click", () => {
    if (aiThinking || state.history.length === 0) return;
    let prev = undoMove(state);
    if (gameConfig.mode === "ai" && prev && prev.turn !== gameConfig.humanColor && prev.history.length > 0) {
      prev = undoMove(prev);
    }
    if (prev) {
      state = prev;
      manualEnd = null;
      if (clocks && !isGameOver()) startClockTicker();
      persistGame();
      renderAll();
      showToast("Zug zurückgenommen");
    }
  });

  els.btnFlip.addEventListener("click", () => {
    flipped = !flipped;
    persistGame();
    renderAll();
  });

  els.btnDraw.addEventListener("click", () => {
    if (isGameOver()) return;
    if (gameConfig.mode === "p2p") {
      if (p2p && p2p.send({ type: "draw_offer" })) {
        showToast("Remis angeboten");
      }
      return;
    }
    manualEnd = { status: "draw_agreed", winner: null, label: "Remis vereinbart" };
    stopClockTicker();
    soundEngine.playGameOver();
    persistGame();
    renderAll();
  });

  els.btnResign.addEventListener("click", () => {
    if (isGameOver()) return;
    const loser =
      gameConfig.mode === "ai" || gameConfig.mode === "p2p"
        ? gameConfig.humanColor
        : state.turn;
    const winner = oppositeColor(loser);
    const winnerName = winner === COLORS.WHITE ? "Weiß" : "Schwarz";
    if (gameConfig.mode === "p2p" && p2p) {
      p2p.send({ type: "resign" });
    }
    clearPendingRequest();
    manualEnd = {
      status: "resign",
      winner,
      label: `Aufgabe – ${winnerName} gewinnt!`,
    };
    stopClockTicker();
    soundEngine.playGameOver();
    persistGame();
    renderAll();
  });

  els.btnRematch.addEventListener("click", () => {
    if (gameConfig.mode !== "p2p" || !p2p || !p2pConnected) return;
    if (p2p.send({ type: "rematch_request" })) {
      showToast("Revanche angefragt");
    }
  });

  els.btnReqAccept.addEventListener("click", () => {
    const kind = p2pPendingRequest;
    clearPendingRequest();
    if (!p2p || !p2pConnected) return;
    if (kind === "draw") {
      p2p.send({ type: "draw_accept" });
      manualEnd = { status: "draw_agreed", winner: null, label: "Remis vereinbart" };
      stopClockTicker();
      soundEngine.playGameOver();
      renderAll();
    } else if (kind === "rematch") {
      p2p.send({ type: "rematch_accept" });
      const nextHostColor =
        p2pRole === "host"
          ? oppositeColor(gameConfig.humanColor)
          : gameConfig.humanColor;
      startP2PMatch({
        hostColor: nextHostColor,
        timeControlKey: gameConfig.timeControlKey,
        isHost: p2pRole === "host",
      });
      showToast("Revanche gestartet – Farben getauscht!");
    }
  });

  els.btnReqDecline.addEventListener("click", () => {
    const kind = p2pPendingRequest;
    clearPendingRequest();
    if (kind === "draw" && p2p && p2pConnected) {
      p2p.send({ type: "draw_decline" });
    }
  });

  // P2P Modal controls
  els.btnP2P.addEventListener("click", () => {
    els.modalP2P.classList.add("open");
    if (p2pConnected) {
      setP2PModalStatus("Aktive Peer-to-Peer-Verbindung.", "connected");
    }
  });

  els.tabP2PHost.addEventListener("click", () => setP2PTab("host"));
  els.tabP2PJoin.addEventListener("click", () => setP2PTab("join"));

  els.btnP2PClose.addEventListener("click", () => {
    els.modalP2P.classList.remove("open");
  });

  els.btnP2PDisconnect.addEventListener("click", () => {
    disconnectP2P(false);
    setP2PModalStatus("Verbindung getrennt.");
    if (gameConfig.mode === "p2p") {
      gameConfig.mode = "local";
    }
    renderAll();
  });

  els.btnP2PCreateOffer.addEventListener("click", async () => {
    try {
      els.btnP2PCreateOffer.disabled = true;
      p2pRole = "host";
      p2pHostSetup = {
        hostColor: els.p2pHostColor.value,
        timeControlKey: els.p2pHostTime.value,
        cardDifficulty: els.p2pHostCardsDiff.value,
        cardSelection: els.p2pHostCardsPick.value,
        crazyMode: els.p2pHostCrazyMode.checked,
        victoryMode: els.p2pHostVictoryMode.checked,
        victoryShared: els.p2pHostVictoryShared.value === "same",
        revealOpponentCards: els.p2pHostRevealCards.checked,
      };
      const conn = ensureP2PConnection();
      const code = await conn.createOffer(p2pHostSetup);
      p2pLastOfferCode = code;
      els.p2pOfferOut.value = code;
      els.btnP2PDisconnect.hidden = false;
      showToast("Einladungs-Code erstellt");
    } catch (err) {
      setP2PModalStatus(err.message || "Fehler beim Erstellen des Codes.", "error");
    } finally {
      els.btnP2PCreateOffer.disabled = false;
    }
  });

  els.btnP2PCopyOffer.addEventListener("click", async () => {
    const val = els.p2pOfferOut.value.trim();
    if (!val) return showToast("Zuerst Code erzeugen");
    try {
      await navigator.clipboard.writeText(val);
      showToast("Code kopiert");
    } catch {
      els.p2pOfferOut.select();
      showToast("Bitte manuell kopieren");
    }
  });

  els.btnP2PCopyLink.addEventListener("click", async () => {
    const val = p2pLastOfferCode || els.p2pOfferOut.value.trim();
    if (!val) return showToast("Zuerst Code erzeugen");
    const link = `${location.origin}${location.pathname}#join=${val}`;
    try {
      await navigator.clipboard.writeText(link);
      showToast("Einladungs-Link kopiert");
    } catch {
      showToast("Link konnte nicht kopiert werden");
    }
  });

  els.btnP2PConnect.addEventListener("click", async () => {
    const answerCode = els.p2pAnswerIn.value.trim();
    if (!answerCode) {
      setP2PModalStatus("Bitte zuerst den Antwort-Code einfügen.", "error");
      return;
    }
    try {
      if (!p2p || p2pRole !== "host") {
        throw new Error("Erzeuge zuerst einen Einladungs-Code.");
      }
      await p2p.acceptAnswer(answerCode);
    } catch (err) {
      setP2PModalStatus(err.message || "Verbindung fehlgeschlagen.", "error");
    }
  });

  els.btnP2PCreateAnswer.addEventListener("click", async () => {
    const offerCode = els.p2pOfferIn.value.trim();
    if (!offerCode) {
      setP2PModalStatus("Bitte zuerst einen Einladungs-Code einfügen.", "error");
      return;
    }
    try {
      els.btnP2PCreateAnswer.disabled = true;
      p2pRole = "guest";
      const conn = ensureP2PConnection();
      const { answerCode } = await conn.acceptOfferAndCreateAnswer(offerCode);
      els.p2pAnswerOut.value = answerCode;
      els.btnP2PDisconnect.hidden = false;
      setP2PModalStatus("Antwort-Code bereit! Sende ihn an den Host zurück.");
      showToast("Antwort-Code erstellt");
    } catch (err) {
      setP2PModalStatus(err.message || "Fehler beim Verarbeiten des Codes.", "error");
    } finally {
      els.btnP2PCreateAnswer.disabled = false;
    }
  });

  els.btnP2PCopyAnswer.addEventListener("click", async () => {
    const val = els.p2pAnswerOut.value.trim();
    if (!val) return showToast("Zuerst Antwort-Code erzeugen");
    try {
      await navigator.clipboard.writeText(val);
      showToast("Antwort-Code kopiert");
    } catch {
      els.p2pAnswerOut.select();
      showToast("Bitte manuell kopieren");
    }
  });

  els.btnFen.addEventListener("click", () => {
    els.fenInput.value = toFEN(state);
    els.modalFen.classList.add("open");
  });

  els.btnFenClose.addEventListener("click", () => {
    els.modalFen.classList.remove("open");
  });

  els.btnFenCopy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(els.fenInput.value.trim());
      showToast("FEN kopiert");
    } catch {
      els.fenInput.select();
      showToast("Bitte manuell kopieren");
    }
  });

  els.btnFenLoad.addEventListener("click", () => {
    const raw = els.fenInput.value.trim();
    try {
      loadFEN(raw); // validate
      startNewGame({ ...gameConfig, fen: raw });
      els.modalFen.classList.remove("open");
      showToast("FEN geladen");
    } catch (err) {
      showToast(err.message || "Ungültige FEN");
    }
  });

  els.selectTheme.addEventListener("change", () => {
    prefs.theme = els.selectTheme.value;
    savePrefs(prefs);
    applyPrefsToUI();
  });

  els.selectSound.addEventListener("change", () => {
    prefs.sound = els.selectSound.value === "on";
    savePrefs(prefs);
    applyPrefsToUI();
  });

  els.selectPieceStyle.addEventListener("change", () => {
    const key = els.selectPieceStyle.value;
    prefs.pieceStyle = key;
    if (PIECE_PRESETS[key]) {
      prefs.pieceColorW = PIECE_PRESETS[key].w;
      prefs.pieceColorB = PIECE_PRESETS[key].b;
    }
    savePrefs(prefs);
    applyPrefsToUI();
  });

  els.colorPieceW.addEventListener("input", () => {
    prefs.pieceStyle = "custom";
    prefs.pieceColorW = els.colorPieceW.value;
    els.selectPieceStyle.value = "custom";
    savePrefs(prefs);
    applyPieceColors();
  });

  els.colorPieceB.addEventListener("input", () => {
    prefs.pieceStyle = "custom";
    prefs.pieceColorB = els.colorPieceB.value;
    els.selectPieceStyle.value = "custom";
    savePrefs(prefs);
    applyPieceColors();
  });

  els.checkCoords.addEventListener("change", () => {
    prefs.coordinates = els.checkCoords.checked;
    savePrefs(prefs);
    renderAll();
  });

  els.checkAutoflip.addEventListener("change", () => {
    prefs.autoFlip = els.checkAutoflip.checked;
    savePrefs(prefs);
  });

  // Close modals on backdrop click
  for (const modal of [els.modalNew, els.modalFen, els.modalP2P]) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }
}

function updateOnlineStatus(swReady = false) {
  if (!navigator.onLine) {
    els.pwaStatus.textContent = "Offline-Modus";
    els.pwaStatus.className = "status-pill offline";
  } else if (swReady) {
    els.pwaStatus.textContent = "Offline bereit";
    els.pwaStatus.className = "status-pill ready";
  } else {
    els.pwaStatus.textContent = "Online";
    els.pwaStatus.className = "status-pill";
  }
}

function registerPWA() {
  window.addEventListener("online", () => updateOnlineStatus(true));
  window.addEventListener("offline", () => updateOnlineStatus(true));

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.btnInstall.hidden = false;
  });

  els.btnInstall.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    els.btnInstall.hidden = true;
  });

  window.addEventListener("appinstalled", () => {
    els.btnInstall.hidden = true;
    showToast("Chess 2 installiert!");
  });

  if ("serviceWorker" in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloading = false;
    let swRegistration = null;

    const checkForSWUpdate = () => {
      if (swRegistration) {
        swRegistration.update().catch(() => {});
      }
    };

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || swReloading) return;
      if (p2p && p2p.isOpen()) {
        showToast("Update bereit – wird beim nächsten Start aktiv.");
        return;
      }
      swReloading = true;
      window.location.reload();
    });

    window.addEventListener("online", checkForSWUpdate);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkForSWUpdate();
      }
    });

    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        swRegistration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          reg.waiting.postMessage({ type: "SKIP_WAITING" });
        }

        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              installing.postMessage({ type: "SKIP_WAITING" });
            }
          });
        });

        reg.update().catch(() => {});
        return navigator.serviceWorker.ready;
      })
      .then(() => updateOnlineStatus(true))
      .catch(() => updateOnlineStatus(false));
  } else {
    updateOnlineStatus(false);
  }
}

// Expose read-only debug handle for testing/inspection
window.__CHESS2__ = {
  getState: () => state,
  getFEN: () => toFEN(state),
  toolRegistry,
};

applyPrefsToUI();
restoreGame();
bindControls();
registerPWA();
renderAll();
maybeScheduleAI();

// Auto-open P2P Join modal when opened with #join=<CODE>
if (location.hash && location.hash.startsWith("#join=")) {
  const rawHash = location.hash;
  history.replaceState(null, "", location.pathname + location.search);
  setP2PTab("join");
  els.p2pOfferIn.value = rawHash;
  els.modalP2P.classList.add("open");
  setP2PModalStatus("Einladungs-Link erkannt – klicke auf „Antwort-Code erzeugen“.");
}
