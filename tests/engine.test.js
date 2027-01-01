import { INITIAL_FEN, algToSq, sqToAlg } from "../src/engine/constants.js";
import { createDefaultToolRegistry } from "../src/engine/hooks.js";
import { saveActions, replayActions } from "../src/engine/replay.js";
import { createInitialState, getRepetitionKey, loadFEN, toFEN } from "../src/engine/state.js";
import {
  applyMove,
  evaluateGameStatus,
  findLegalMove,
  generateLegalMoves,
  isInsufficientMaterial,
  perft,
  undoMove,
} from "../src/engine/rules.js";
import { chooseBestAction, chooseBestMove, chooseCardAction } from "../src/engine/ai.js";
import {
  VICTORY_CARD_POOL,
  assignVictoryCards,
  checkVictoryCards,
  dealVictoryCards,
} from "../src/engine/victory-cards.js";
import {
  decodeSignalPayload,
  encodeSignalPayload,
  extractSignalCode,
} from "../src/p2p.js";
import {
  CARD_POOL,
  assignDecks,
  dealDeckForConfig,
  dealRandomCards,
  getCardCountForDifficulty,
  getCardStatus,
  playCard,
  registerCardHooks,
} from "../src/engine/cards.js";

function assert(condition, msg) {
  if (!condition) throw new Error(msg);
}

function assertEq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg}: erwartet ${expected}, erhalten ${actual}`);
  }
}

function playUCI(state, uciList) {
  let s = state;
  for (const uci of uciList) {
    const from = algToSq(uci.slice(0, 2));
    const to = algToSq(uci.slice(2, 4));
    const promo = uci.length === 5 ? uci[4] : null;
    const move = findLegalMove(s, from, to, promo);
    assert(move !== null, `Legaler Zug nicht gefunden: ${uci}`);
    s = applyMove(s, move);
  }
  return s;
}

function cardFixture(fen, w = [], b = []) {
  const reg = createDefaultToolRegistry();
  registerCardHooks(reg);
  let state = assignDecks(loadFEN(fen), w, b);
  const find = (uci) => findLegalMove(
    state, algToSq(uci.slice(0, 2)), algToSq(uci.slice(2)), null, reg
  );
  return {
    reg, find,
    get state() { return state; },
    ready(id) { return getCardStatus(state, state.turn, id).canUse; },
    card(id, square) {
      const payload = square ? { sq: algToSq(square) } : {};
      state = playCard(state, state.turn, id, payload, reg);
    },
    move(uci) {
      const move = find(uci);
      assert(move, `Zug fehlt ${uci}`);
      state = applyMove(state, move, reg);
    },
  };
}

const midgame = INITIAL_FEN.replace(/ 1$/, " 10");

const tests = [
  {
    name: "Matt und Patt haben Vorrang vor Karten",
    fn() {
      for (const [fen, result] of [
        ["k6R/8/1K6/8/8/8/8/8 b - - 0 7", "checkmate"],
        ["k7/8/1QK5/8/8/8/8/8 b - - 0 7", "stalemate"],
      ]) {
        const g = cardFixture(fen, [], ["crazy_double_queen"]);
        Object.assign(g.state, evaluateGameStatus(g.state, g.reg));
        assertEq(g.state.status, result, result);
        assert(!g.ready("crazy_double_queen"), "Karten gesperrt");
      }
    },
  },
  {
    name: "Königssicherheit bei Geister-Sprung und Westwind",
    fn() {
      const jump = cardFixture("4k3/8/5B2/8/8/8/8/R3K3 w - - 0 6", ["knight_step"]);
      jump.card("knight_step", "f6");
      assert(jump.find("f6h7"), "Freier Sprung");
      assert(!jump.find("f6e8"), "Kein Königsschlag");
      const wind = cardFixture("k3r3/8/8/8/8/8/4P3/4K3 w - - 0 6", ["gravity_left"]);
      assert(!wind.ready("gravity_left"), "Eigener König bliebe im Schach");
    },
  },
  {
    name: "En passant prüft Ziel, Schutz und Ablauf nach Zugkarte",
    fn() {
      const shield = cardFixture("4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 5", [], ["aegis_pawn"]);
      shield.card("aegis_pawn", "d7");
      shield.move("d7d5");
      assert(!shield.find("e5d6"), "Bauer geschützt");
      const wall = cardFixture("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 5", ["wall"]);
      assert(wall.find("e5d6"), "Vor der Barriere möglich");
      wall.card("wall", "d6");
      assert(!wall.find("e5d6"), "Ziel blockiert");
      const expired = cardFixture("4k3/2p5/8/3pP3/8/8/8/1N2K3 w - d6 0 5", ["knight_to_bishop"]);
      expired.card("knight_to_bishop", "b1");
      assertEq(expired.state.enPassant, -1, "Recht abgelaufen");
      assert(!expired.find("c7d6"), "Kein Phantomschlag");
    },
  },
  {
    name: "Rochade prüft eingefrorene Türme und Barrieren",
    fn() {
      const ice = cardFixture("4k3/p7/8/8/8/8/8/4K2R b K - 0 5", [], ["freeze"]);
      ice.card("freeze", "h1");
      ice.move("a7a6");
      assert(!ice.find("e1g1"), "Turm eingefroren");
      const ring = cardFixture("4k3/8/8/8/8/8/8/4K2R w K - 0 5", ["crazy_fortress_ring"]);
      assert(ring.find("e1g1"), "Vor Festungsring möglich");
      ring.card("crazy_fortress_ring");
      assert(!ring.find("e1g1"), "Barriere auf f1");
    },
  },
  {
    name: "Bauernsprint respektiert Frost und Umwandlungsreihe",
    fn() {
      const ice = cardFixture("4k3/p7/8/8/4P3/8/8/4K3 b - - 0 6", ["pawn_sprint"], ["freeze"]);
      ice.card("freeze", "e4");
      ice.move("a7a6");
      assert(!ice.ready("pawn_sprint"), "Eingefroren");
      const edge = cardFixture("7k/8/4P3/8/8/8/8/K7 w - - 0 6", ["pawn_sprint", "pos_sprint_2"]);
      assert(!edge.ready("pawn_sprint") && !edge.ready("pos_sprint_2"), "Kein Bauer auf e8");
    },
  },
  {
    name: "Keine wirkungslosen Karten, Zeitboni ohne Uhr oder Tausch ohne Partner",
    fn() {
      const ids = ["king_bunker", "center_freeze", "shatter_shield", "cleanse", "clock_bonus"];
      const g = cardFixture(midgame, ids);
      g.state.hasClock = false;
      for (const id of ids) assert(!g.ready(id), id);
      const single = cardFixture("4k3/8/8/8/8/8/P7/4K3 w - - 0 6", ["pawn_swap"]);
      assert(!single.ready("pawn_swap"), "Kein zweiter Bauer");
    },
  },
  {
    name: "Krönungs-Chaos ordnet jeder Dame den nächsten verfügbaren Springer zu",
    fn() {
      const g = cardFixture("4k3/8/8/8/8/8/8/N3K1NQ w - - 0 10", ["royal_swap_all"]);
      g.card("royal_swap_all");
      assertEq(g.state.board[algToSq("g1")].type, "q", "Nächster Springer");
      const two = cardFixture("4k3/8/8/8/8/8/8/NQ2K1NQ w - - 0 10", ["royal_swap_all"]);
      two.card("royal_swap_all");
      for (const sq of ["a1", "g1"]) assertEq(two.state.board[algToSq(sq)].type, "q", sq);
    },
  },
  {
    name: "Keine dreifache Wiederholung mit aktiver Barriere",
    fn() {
      const g = cardFixture(midgame, ["iron_wall"]);
      for (const uci of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6"]) g.move(uci);
      g.card("iron_wall", "e4");
      g.move("f3g1");
      g.move("f6g8");
      assertEq(g.state.status, "playing", "Kein verfrühtes Remis");
      const key = getRepetitionKey(g.state);
      const fen = toFEN(g.state);
      g.state.boardModifiers[algToSq("e4")].untilPly++;
      assert(getRepetitionKey(g.state) !== key, "Restdauer zählt");
      assertEq(toFEN(g.state), fen, "FEN bleibt unverändert");
    },
  },
  {
    name: "Schach und Umwandlung durch Zugkarten zählen für Gewinnkarten",
    fn() {
      const g = cardFixture("4k3/8/2N5/8/8/8/8/R3K3 w - - 0 6", ["knight_to_bishop"]);
      g.state.victoryStats.checksGiven.w = 2;
      g.state.victoryCards.w = ["triple_check"];
      g.card("knight_to_bishop", "c6");
      assertEq(g.state.status, "check", "Schach");
      assertEq(checkVictoryCards(g.state)?.winner, "w", "Drittes Schach");
      const promotion = cardFixture("7k/P7/8/8/8/8/8/K7 w - - 0 6", ["french_revolution"]);
      promotion.state.victoryCards.w = ["promotion_glory"];
      promotion.card("french_revolution");
      assertEq(checkVictoryCards(promotion.state)?.winner, "w", "Krönungsmarsch");
    },
  },
  {
    name: "Karten-Nachrichten spielen alle Zufallsentscheidungen ohne neue Auslosung nach",
    fn() {
      for (const id of ["card_draw", "card_sabotage", "card_refresh", "crazy_triple_draw",
                        "secret_jackpot", "queen_to_rook", "secret_time_warp", "coin_flip", "crazy_nuke"]) {
        const g = cardFixture(midgame, [id, "shield", "wall"], ["freeze", "king_bunker"]);
        g.state.tools.w[1].used = g.state.tools.w[2].used = true;
        const initial = g.state;
        g.card(id);
        const payload = JSON.parse(JSON.stringify(g.state.lastMove.payload));
        const random = Math.random;
        try {
          Math.random = () => { throw new Error("Erneute Auslosung bei " + id); };
          const replay = playCard(initial, "w", id, payload, g.reg);
          assertEq(JSON.stringify(replay.tools), JSON.stringify(g.state.tools), id);
          assertEq(toFEN(replay), toFEN(g.state), id);
        } finally {
          Math.random = random;
        }
      }
    },
  },
  {
    name: "Speichern und Laden erhält Sonderzug, Zufallskarte und Undo mit Uhr",
    fn() {
      const g = cardFixture(midgame, ["boost_pawn_diag_free"], ["card_draw"]);
      g.card("boost_pawn_diag_free", "e2");
      g.move("e2d3");
      g.card("card_draw");
      g.state.history.at(-1).clocks = { w: 42000, b: 38000 };
      const saved = JSON.parse(JSON.stringify({ initialFen: midgame, ...saveActions(g.state) }));
      const restored = replayActions(saved, true, g.reg);
      assertEq(toFEN(restored), toFEN(g.state), "Stellung nach Sonderzug");
      assertEq(JSON.stringify(restored.tools), JSON.stringify(g.state.tools), "Beide Hände");
      assertEq(restored.moves.length, 3, "Alle Aktionen");
      assertEq(restored.moves[2].moveNumber, 10, "Gleiche Zugnummer");
      assertEq(undoMove(restored).clocks.b, 38000, "Zeit vor Nachziehen");
      const legacy = replayActions({ initialFen: INITIAL_FEN, uciMoves: ["e2e4"] }, false, g.reg);
      assertEq(legacy.turn, "b", "Alter Spielstand");
    },
  },
  {
    name: "Extrazug gibt ein neues Kartenlimit",
    fn() {
      const g = cardFixture(midgame, ["extra_tempo", "card_draw"]);
      g.card("extra_tempo");
      assert(!g.ready("card_draw"), "Noch derselbe Zug");
      g.move("g1f3");
      assert(g.ready("card_draw"), "Extrazug");
    },
  },
  {
    name: "KI findet einen vorteilhaften Positionstausch",
    fn() {
      const g = cardFixture("4k3/8/8/8/3R4/8/8/N3K3 w - - 0 10", ["swap_allies"]);
      const random = Math.random;
      try {
        Math.random = () => 0;
        const action = chooseCardAction(g.state, "hard", g.reg);
        assertEq(action?.cardId, "swap_allies", "Tausch gewählt");
      } finally {
        Math.random = random;
      }
    },
  },
  {
    name: "FEN Round-Trip (Startposition)",
    fn() {
      const s = createInitialState();
      assertEq(toFEN(s), INITIAL_FEN, "Start-FEN stimmt nicht überein");
    },
  },
  {
    name: "Perft Startposition (Depth 1 = 20, Depth 2 = 400, Depth 3 = 8902)",
    fn() {
      const s = createInitialState();
      assertEq(perft(s, 1), 20, "Perft(1)");
      assertEq(perft(s, 2), 400, "Perft(2)");
      assertEq(perft(s, 3), 8902, "Perft(3)");
    },
  },
  {
    name: "Perft Kiwipete (Depth 1 = 48, Depth 2 = 2039)",
    fn() {
      const s = loadFEN(
        "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"
      );
      assertEq(perft(s, 1), 48, "Kiwipete Perft(1)");
      assertEq(perft(s, 2), 2039, "Kiwipete Perft(2)");
    },
  },
  {
    name: "Rochade: legal, blockiert, durch Schach, und Turm-Schlag entzieht Recht",
    fn() {
      // Both sides can castle both ways
      let s = loadFEN("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
      let moves = generateLegalMoves(s);
      assert(moves.some((m) => m.castle === "K"), "Weiß O-O sollte legal sein");
      assert(moves.some((m) => m.castle === "Q"), "Weiß O-O-O sollte legal sein");

      // Attacked through f1 blocks O-O
      s = loadFEN("r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1");
      moves = generateLegalMoves(s);
      assert(!moves.some((m) => m.castle === "K"), "Weiß O-O durch Schach verboten");
      assert(moves.some((m) => m.castle === "Q"), "Weiß O-O-O sollte weiter legal sein");

      // Capturing h8 rook revokes black kingside castling
      s = loadFEN("4k2r/8/8/8/8/8/8/4K2R w k - 0 1");
      const capRook = findLegalMove(s, algToSq("h1"), algToSq("h8"));
      assert(capRook !== null, "Turmschlag h1xh8 legal");
      s = applyMove(s, capRook);
      assertEq(s.castling.bK, false, "bK Rochaderecht nach Turmschlag auf h8");
    },
  },
  {
    name: "En Passant + horizontale Fesselung (kein aufgedecktes Schach)",
    fn() {
      const s = loadFEN("8/8/8/K2pP2r/8/8/8/7k w - d6 0 1");
      const ep = findLegalMove(s, algToSq("e5"), algToSq("d6"));
      assertEq(ep, null, "En passant muss verboten sein (horizontale Fesselung)");
    },
  },
  {
    name: "En Passant (regulär) schlägt gegnerischen Bauern korrekt",
    fn() {
      let s = createInitialState();
      s = playUCI(s, ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
      assertEq(s.board[algToSq("d5")], null, "Geschlagener Bauer auf d5 entfernt");
      assert(
        s.board[algToSq("d6")] && s.board[algToSq("d6")].type === "p",
        "Weißer Bauer auf d6"
      );
      assertEq(s.lastMove.enPassant, true, "lastMove.enPassant Flag");
    },
  },
  {
    name: "Bauernumwandlung (alle 4 Figuren inkl. Schlagumwandlung)",
    fn() {
      const s = loadFEN("1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1");
      const promos = generateLegalMoves(s).filter((m) => m.promotion);
      // 4 push promos + 4 capture promos = 8
      assertEq(promos.length, 8, "Anzahl der Umwandlungszüge");
      const capQ = findLegalMove(s, algToSq("a7"), algToSq("b8"), "q");
      assert(capQ !== null, "Schlagumwandlung a7xb8=Q");
      const after = applyMove(s, capQ);
      assertEq(after.board[algToSq("b8")].type, "q", "Dame auf b8");
    },
  },
  {
    name: "Schachmatt (Narrenmatt)",
    fn() {
      const s = playUCI(createInitialState(), ["f2f3", "e7e5", "g2g4", "d8h4"]);
      assertEq(s.status, "checkmate", "Status muss checkmate sein");
      assertEq(s.winner, "b", "Schwarz gewinnt");
      assertEq(s.lastMove.san, "Qh4#", "SAN muss Qh4# sein");
    },
  },
  {
    name: "Patt-Erkennung",
    fn() {
      // Nach 1. Kf6-g6 wäre h8 matt, aber hier: 7k/5Q2/5K2/8/8/8/8/8 w - - 0 1 -> Kf6-g6 ist Patt!
      const s = loadFEN("7k/5Q2/5K2/8/8/8/8/8 w - - 0 1");
      const m = findLegalMove(s, algToSq("f6"), algToSq("g6"));
      assert(m !== null, "Kf6-g6 sollte legal sein");
      const stal = applyMove(s, m);
      assertEq(stal.status, "stalemate", "Status muss stalemate sein");
    },
  },
  {
    name: "Ungenügendes Material",
    fn() {
      assert(isInsufficientMaterial(loadFEN("8/8/8/4k3/8/8/8/4K3 w - - 0 1").board), "K vs K");
      assert(isInsufficientMaterial(loadFEN("8/8/8/4k3/8/2B5/8/4K3 w - - 0 1").board), "K+B vs K");
      assert(isInsufficientMaterial(loadFEN("8/8/8/4k3/8/2N5/8/4K3 w - - 0 1").board), "K+N vs K");
      // h5 = helles Feld (r3+c7=10), d3 = helles Feld (r5+c3=8)
      assert(
        isInsufficientMaterial(loadFEN("8/8/8/4k2b/8/3B4/8/4K3 w - - 0 1").board),
        "K+B vs K+B gleichfarbig"
      );
      // h5 = helles Feld (10), c3 = dunkles Feld (7)
      assert(
        !isInsufficientMaterial(loadFEN("8/8/8/4k2b/8/2B5/8/4K3 w - - 0 1").board),
        "K+B vs K+B ungleichfarbig ist kein automatisches Remis"
      );
    },
  },
  {
    name: "Dreifache Stellungswiederholung",
    fn() {
      const s = playUCI(createInitialState(), [
        "g1f3", "g8f6",
        "f3g1", "f6g8",
        "g1f3", "g8f6",
        "f3g1", "f6g8",
      ]);
      assertEq(s.status, "draw_repetition", "Status muss draw_repetition sein");
    },
  },
  {
    name: "50-Züge-Regel",
    fn() {
      const s = loadFEN("4k3/8/8/8/8/8/8/R3K3 w - - 99 50");
      const m = findLegalMove(s, algToSq("a1"), algToSq("a2"));
      const after = applyMove(s, m);
      assertEq(after.status, "draw_fifty", "Status muss draw_fifty sein");
    },
  },
  {
    name: "SAN-Disambiguierung (zwei Springer)",
    fn() {
      const s = loadFEN("4k3/8/8/8/3N1N2/8/8/4K3 w - - 0 1");
      const m = findLegalMove(s, algToSq("d4"), algToSq("e6"));
      const after = applyMove(s, m);
      assertEq(after.lastMove.san, "Nde6", "SAN Disambiguierung Nde6");
    },
  },
  {
    name: "Undo stellt vorherige Stellung exakt wieder her",
    fn() {
      const start = createInitialState();
      const s1 = playUCI(start, ["e2e4", "e7e5", "g1f3"]);
      const back1 = undoMove(s1);
      assertEq(back1.turn, "w", "Zugrecht nach 1x Undo");
      assertEq(back1.moves.length, 2, "Zugliste nach 1x Undo");
      const back3 = undoMove(undoMove(back1));
      assertEq(toFEN(back3), INITIAL_FEN, "Exakte Start-FEN nach 3x Undo");
    },
  },
  {
    name: "KI liefert einen legalen Zug",
    fn() {
      const s = createInitialState();
      const aiMove = chooseBestMove(s, "easy");
      assert(aiMove !== null, "KI-Zug darf nicht null sein");
      const legal = generateLegalMoves(s);
      assert(
        legal.some((m) => m.from === aiMove.from && m.to === aiMove.to),
        `KI-Zug ${sqToAlg(aiMove.from)}${sqToAlg(aiMove.to)} muss legal sein`
      );
    },
  },
  {
    name: "ToolRegistry Hook Smoke-Test (Chess 2 Erweiterbarkeit)",
    fn() {
      const reg = createDefaultToolRegistry();
      let hookCalled = false;
      reg.registerTool({
        id: "dummy-shield",
        name: "Schild",
        modifyLegalMoves(st, moves) {
          hookCalled = true;
          return moves;
        },
        onAfterMove(st) {
          st.boardModifiers["test"] = { active: true };
          return st;
        },
      });
      assertEq(reg.hasActiveTools(), true, "Registry meldet aktives Tool");
      const s = createInitialState();
      const legal = generateLegalMoves(s, reg);
      assertEq(hookCalled, true, "modifyLegalMoves wurde aufgerufen");
      const after = applyMove(s, legal[0], reg);
      assertEq(after.boardModifiers.test.active, true, "onAfterMove wurde ausgeführt");
    },
  },
  {
    name: "P2P Signaling-Codec Round-Trip (Encode -> Decode)",
    async fn() {
      const original = {
        v: 1,
        t: "offer",
        s: "v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\ns=-\r\n",
        m: { hostColor: "w", timeControlKey: "300+0" },
      };
      const code = await encodeSignalPayload(original);
      assert(code.startsWith("C2Z:") || code.startsWith("C2P:"), "Gültiges Präfix");
      const decoded = await decodeSignalPayload(code);
      assertEq(decoded.t, "offer", "Typ");
      assertEq(decoded.s, original.s, "SDP");
      assertEq(decoded.m.hostColor, "w", "Meta hostColor");
      assertEq(decoded.m.timeControlKey, "300+0", "Meta timeControlKey");
    },
  },
  {
    name: "P2P Signaling-Link (#join=<CODE>) Extraktion & Fehlerbehandlung",
    async fn() {
      const code = await encodeSignalPayload({ v: 1, t: "answer", s: "v=0\r\n" });
      const url = `http://localhost:8080/#join=${code}`;
      assertEq(extractSignalCode(url), code, "Code aus Hash-URL extrahiert");
      const decoded = await decodeSignalPayload(url);
      assertEq(decoded.t, "answer", "Decode aus URL");

      let threw = false;
      try {
        await decodeSignalPayload("ungueltig123");
      } catch {
        threw = true;
      }
      assertEq(threw, true, "Ungültiger Code muss Fehler werfen");
    },
  },
  {
    name: "Spezial-Karten: Schwierigkeitsgrad (5/4/3/0) & Zufalls-Deal ohne Duplikate",
    fn() {
      assertEq(getCardCountForDifficulty("easy"), 5, "Einfach = 5 Karten");
      assertEq(getCardCountForDifficulty("normal"), 4, "Normal = 4 Karten");
      assertEq(getCardCountForDifficulty("hard"), 3, "Schwer = 3 Karten");
      assertEq(getCardCountForDifficulty("classic"), 0, "Klassik = 0 Karten");
      const dealt = dealRandomCards(5);
      assertEq(dealt.length, 5, "5 Karten ausgeteilt");
      assertEq(new Set(dealt).size, 5, "Keine Duplikate im Deck");
    },
  },
  {
    name: "Spezial-Karten: Schildwall & Eisfalle über ToolRegistry-Hooks",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      let s = loadFEN("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 5");
      s = assignDecks(s, ["shield", "wall"], ["freeze"]);
      // Protect e4 pawn with shield
      s = playCard(s, "w", "shield", { sq: algToSq("e4") }, reg);
      assertEq(getCardStatus(s, "w", "wall").canUse, false, "Max 1 Karte pro Zug");

      // Advance white move (e4 is safe)
      s = applyMove(s, findLegalMove(s, algToSq("e1"), algToSq("e2")), reg);
      // Black should NOT be able to capture shielded e4 pawn
      const blackMoves = generateLegalMoves(s, reg);
      assert(
        !blackMoves.some((m) => m.from === algToSq("d5") && m.to === algToSq("e4")),
        "Geschützter Bauer auf e4 darf nicht geschlagen werden"
      );

      // Black freezes White's e4 pawn
      s = playCard(s, "b", "freeze", { sq: algToSq("e4") }, reg);
      s = applyMove(s, findLegalMove(s, algToSq("e8"), algToSq("e7")), reg);
      const whiteMoves = generateLegalMoves(s, reg);
      assert(
        !whiteMoves.some((m) => m.from === algToSq("e4")),
        "Eingefrorener Bauer auf e4 darf nicht ziehen"
      );
    },
  },
  {
    name: "Spezial-Karten: Geister-Sprung, Feld-Barriere, Bauernsprint & Undo",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      let s = createInitialState();
      s = assignDecks(s, ["knight_step", "pawn_sprint", "wall"], []);
      // Knight step on a2 pawn allows moving to b4 / c3
      s = playCard(s, "w", "knight_step", { sq: algToSq("a2") }, reg);
      const moves = generateLegalMoves(s, reg);
      assert(
        moves.some((m) => m.from === algToSq("a2") && m.to === algToSq("b4")),
        "Geister-Sprung erlaubt a2->b4"
      );
      // Undo restores unused card
      const undone = undoMove(s);
      assertEq(undone.tools.w[0].used, false, "Undo stellt Karte als unbenutzt wieder her");

      // Pawn sprint from rank 3 moves 2 squares and ends turn
      let sp = loadFEN("4k3/8/8/8/8/4P3/8/4K3 w - - 0 4");
      sp = assignDecks(sp, ["pawn_sprint"], []);
      sp = playCard(sp, "w", "pawn_sprint", { sq: algToSq("e3") }, reg);
      assertEq(sp.turn, "b", "Bauernsprint beendet den Zug");
      assert(sp.board[algToSq("e5")]?.type === "p", "Bauer steht auf e5");
    },
  },
  {
    name: "214 Bonuskarten: 191 Regulär, 13 Crazy, 10 Secret, eindeutige IDs & Namen",
    fn() {
      assertEq(CARD_POOL.length, 214, "CARD_POOL muss exakt 214 Karten enthalten");
      const ids = new Set(CARD_POOL.map((c) => c.id));
      const names = new Set(CARD_POOL.map((c) => c.name));
      assertEq(ids.size, 214, "Alle 214 Karten-IDs müssen eindeutig sein");
      assertEq(names.size, 214, "Alle 214 Kartennamen müssen eindeutig sein");
      assertEq(CARD_POOL.filter((c) => c.category === "Crazy").length, 13, "13 Crazy-Karten");
      assertEq(CARD_POOL.filter((c) => c.category === "Secret").length, 10, "10 Secret-Karten");
    },
  },
  {
    name: "Waddles der Pinguin & Coin Flip (deterministischer Münzwurf)",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      // Waddles freezes & slides enemy knight on d5 back to d6
      let s1 = loadFEN("4k3/8/8/3n4/8/8/8/4K3 w - - 0 4");
      s1 = assignDecks(s1, ["waddles_penguin"], []);
      s1 = playCard(s1, "w", "waddles_penguin", { sq: algToSq("d5") }, reg);
      assertEq(s1.board[algToSq("d5")], null, "Springer von d5 weggerutscht");
      assertEq(s1.board[algToSq("d6")]?.type, "n", "Springer auf d6 gelandet");
      assert(s1.board[algToSq("d6")]?.meta?.frozenUntilPly > s1.ply, "Springer eingefroren");

      // Coin Flip: Heads -> White draws 2
      let s2 = loadFEN("4k3/8/8/8/8/8/8/4K3 w - - 0 4");
      s2 = assignDecks(s2, ["coin_flip"], []);
      s2 = playCard(s2, "w", "coin_flip", { coinResult: { heads: true, drawn: ["shield", "wall"] } }, reg);
      assertEq(s2.tools.w.length, 3, "Kopf: Weiß zieht 2 Karten");

      // Coin Flip: Tails -> Black draws 1
      let s3 = loadFEN("4k3/8/8/8/8/8/8/4K3 w - - 0 4");
      s3 = assignDecks(s3, ["coin_flip"], []);
      s3 = playCard(s3, "w", "coin_flip", { coinResult: { heads: false, drawn: ["freeze"] } }, reg);
      assertEq(s3.tools.b.length, 1, "Zahl: Schwarz zieht 1 Karte");
    },
  },
  {
    name: "Französische Revolution: stürzt ungeschützte Damen & rückt Bauern vor",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      // d5 = White queen (unshielded -> pawn), d8 = Black queen (back rank -> knight),
      // h4 = White queen (shielded -> stays queen), a2 = White pawn (advances to a3)
      let s = loadFEN("3qk3/8/8/3Q4/7Q/8/P7/4K3 w - - 0 6");
      s.board[algToSq("h4")].meta.shieldUntilPly = s.ply + 4;
      s = assignDecks(s, ["french_revolution"], []);
      const after = playCard(s, "w", "french_revolution", {}, reg);

      assertEq(after.board[algToSq("d5")]?.type, "p", "Ungeschützte Dame auf d5 wird Bauer");
      assertEq(after.board[algToSq("d8")]?.type, "n", "Dame auf Grundreihe d8 wird Springer");
      assertEq(after.board[algToSq("h4")]?.type, "q", "Geschützte Dame auf h4 bleibt Dame");
      assertEq(after.board[algToSq("a2")], null, "Bauer hat a2 verlassen");
      assertEq(after.board[algToSq("a3")]?.type, "p", "Bauer ist nach a3 vorgerückt");
      assertEq(after.turn, "b", "Zug wechselt zu Schwarz");
    },
  },
  {
    name: "Secret-Karten: Drop-Chance (0% / 100% / aus) & Effekte",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      const noSecret = dealDeckForConfig("normal", false, { allowSecret: false, secretChance: 1 });
      assert(
        noSecret.every((id) => CARD_POOL.find((c) => c.id === id)?.category !== "Secret"),
        "Manuelle Wahl enthält niemals Secret-Karten"
      );
      const zeroChance = dealDeckForConfig("normal", false, { allowSecret: true, secretChance: 0 });
      assert(
        zeroChance.every((id) => CARD_POOL.find((c) => c.id === id)?.category !== "Secret"),
        "Chance 0 liefert keine Secret-Karte"
      );
      const fullChance = dealDeckForConfig("normal", false, { allowSecret: true, secretChance: 1 });
      assertEq(
        fullChance.filter((id) => CARD_POOL.find((c) => c.id === id)?.category === "Secret").length,
        1,
        "Chance 1 liefert exakt 1 Secret-Karte"
      );

      // Goldener Bauer
      let s1 = loadFEN("4k3/8/8/8/8/8/P7/4K3 w - - 0 1");
      s1 = assignDecks(s1, ["secret_golden_pawn"], []);
      s1 = playCard(s1, "w", "secret_golden_pawn", { sq: algToSq("a2") }, reg);
      assertEq(s1.board[algToSq("a2")]?.type, "q", "Goldener Bauer wird zur Dame");
      assert(s1.board[algToSq("a2")]?.meta?.shieldUntilPly > s1.ply - 1, "Hat Schild");

      // Midas-Berührung
      let s2 = loadFEN("4k3/8/8/3r4/8/8/8/4K3 w - - 0 6");
      s2 = assignDecks(s2, ["secret_midas_touch"], []);
      s2 = playCard(s2, "w", "secret_midas_touch", { sq: algToSq("d5") }, reg);
      assertEq(s2.board[algToSq("d5")]?.type, "p", "Midas verwandelt Turm in Bauer");

      // Jackpot
      let s3 = loadFEN("4k3/8/8/8/8/8/8/4K3 w - - 0 4");
      s3 = assignDecks(s3, ["secret_jackpot"], []);
      s3 = playCard(s3, "w", "secret_jackpot", {}, reg);
      assertEq(s3.tools.w.length, 4, "Jackpot zieht 3 neue Karten");
      assertEq(s3.cardUsedThisTurn, false, "Jackpot erlaubt sofort noch eine Karte");
    },
  },
  {
    name: "Atombombe (crazy_nuke): verwandelt bis zu 3 Figuren beider Seiten (ohne König) & P2P-Replay",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      let s = loadFEN("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 4");
      s = assignDecks(s, ["crazy_nuke"], []);
      const after = playCard(s, "w", "crazy_nuke", {}, reg);
      assertEq(after.turn, "b", "Atombombe beendet den Zug");

      const muts = after.lastMove?.mutations || [];
      assert(muts.length >= 3 && muts.length <= 6, `Erwartet 3..6 Mutationen, erhalten ${muts.length}`);

      // Verify both kings still exist and no pawn on rank 1 or 8
      assert(after.board.some((p) => p?.type === "k" && p?.color === "w"), "Weißer König lebt");
      assert(after.board.some((p) => p?.type === "k" && p?.color === "b"), "Schwarzer König lebt");
      for (let c = 0; c < 8; c++) {
        assert(after.board[c]?.type !== "p", "Kein Bauer auf Reihe 8");
        assert(after.board[56 + c]?.type !== "p", "Kein Bauer auf Reihe 1");
      }

      // Deterministic P2P replay
      const replay = playCard(s, "w", "crazy_nuke", { mutations: muts }, reg);
      for (const m of muts) {
        assertEq(
          replay.board[m.sq]?.type,
          after.board[m.sq]?.type,
          `Deterministischer P2P-Replay auf Feld ${m.sq}`
        );
      }
    },
  },
  {
    name: "Crazy-Modus: Deal + Sofort-Krönung, Zeitstopp, Götterschild, Thronraub, Meteor",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      const normalOnly = dealDeckForConfig("normal", false);
      assertEq(normalOnly.length, 4, "Normal ohne Crazy = 4 Karten");
      assert(
        normalOnly.every((id) => CARD_POOL.find((c) => c.id === id)?.category !== "Crazy"),
        "Normaler Deal enthält keine Crazy-Karte"
      );

      const crazyDeck = dealDeckForConfig("normal", true);
      assertEq(crazyDeck.length, 5, "Normal + Crazy = 5 Karten");
      const crazyCount = crazyDeck.filter(
        (id) => CARD_POOL.find((c) => c.id === id)?.category === "Crazy"
      ).length;
      assertEq(crazyCount, 1, "Exakt 1 Crazy-Karte im Deck");

      let s1 = loadFEN("4k3/8/8/8/8/8/P7/4K3 w - - 0 1");
      s1 = assignDecks(s1, ["crazy_queen_coronation"], []);
      s1 = playCard(s1, "w", "crazy_queen_coronation", { sq: algToSq("a2") }, reg);
      assertEq(s1.board[algToSq("a2")]?.type, "q", "Sofort-Krönung macht Bauer auf a2 zur Dame");

      let s2 = loadFEN("4k3/8/8/3n4/8/8/8/4K3 w - - 0 6");
      s2 = assignDecks(s2, ["crazy_royal_swap"], []);
      s2 = playCard(s2, "w", "crazy_royal_swap", { sq: algToSq("d5") }, reg);
      assertEq(s2.board[algToSq("d5")]?.color, "w", "Thronraub bekehrt Springer auf d5");

      let s3 = loadFEN("4k3/8/8/3r4/8/8/8/4K3 w - - 0 6");
      s3 = assignDecks(s3, ["crazy_meteor"], []);
      s3 = playCard(s3, "w", "crazy_meteor", { sq: algToSq("d5") }, reg);
      assertEq(s3.board[algToSq("d5")], null, "Meteoriteneinschlag entfernt Turm auf d5");

      let s4 = loadFEN("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 6");
      s4 = assignDecks(s4, ["crazy_time_stop"], []);
      s4 = playCard(s4, "w", "crazy_time_stop", {}, reg);
      s4 = applyMove(s4, findLegalMove(s4, algToSq("e1"), algToSq("e2")), reg);
      const bMoves = generateLegalMoves(s4, reg);
      assert(!bMoves.some((m) => m.from === algToSq("d5")), "Zeitstopp friert gegn. Bauern ein");
    },
  },
  {
    name: "Wilder Westen: ALLE Springer auf Startfeld oder nächstes freies Feld",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      // 1. Freie Startfelder: Springer aus der Mitte kehren exakt auf b1, g1, b8, g8 zurück
      let s1 = loadFEN("4k3/8/2n2n2/8/8/2N2N2/8/4K3 w - - 0 5");
      s1 = assignDecks(s1, ["wild_west"], []);
      s1 = playCard(s1, "w", "wild_west", {}, reg);
      assertEq(s1.turn, "b", "Wilder Westen beendet den Zug");
      assertEq(s1.board[algToSq("b1")]?.type, "n", "Weißer Springer auf b1");
      assertEq(s1.board[algToSq("g1")]?.type, "n", "Weißer Springer auf g1");
      assertEq(s1.board[algToSq("b8")]?.type, "n", "Schwarzer Springer auf b8");
      assertEq(s1.board[algToSq("g8")]?.type, "n", "Schwarzer Springer auf g8");

      // 2. Blockierte Startfelder: g1 von Turm belegt, b8 von Läufer belegt
      let s2 = loadFEN("1b2k3/8/2n5/8/8/5N2/8/4K1R1 w - - 0 5");
      s2 = assignDecks(s2, ["wild_west"], []);
      s2 = playCard(s2, "w", "wild_west", {}, reg);
      assertEq(s2.board[algToSq("g1")]?.type, "r", "Turm bleibt auf g1");
      assertEq(s2.board[algToSq("b8")]?.type, "b", "Läufer bleibt auf b8");
      // Weißer Springer muss auf f1, h1 oder g2 (Distanz 1 von g1) landen
      const wNearest = ["f1", "h1", "g2"].some(
        (sq) => s2.board[algToSq(sq)]?.type === "n" && s2.board[algToSq(sq)]?.color === "w"
      );
      assert(wNearest, "Weißer Springer landet auf dem nächsten freien Feld neben g1");
      // Schwarzer Springer muss auf a8, c8 oder b7 (Distanz 1 von b8) landen
      const bNearest = ["a8", "c8", "b7"].some(
        (sq) => s2.board[algToSq(sq)]?.type === "n" && s2.board[algToSq(sq)]?.color === "b"
      );
      assert(bNearest, "Schwarzer Springer landet auf dem nächsten freien Feld neben b8");
    },
  },
  {
    name: "Bonuskarten Smoke-Test: Umschulung, Nachziehen, Sabotage, Sperre",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      let s = loadFEN("4k3/8/8/8/8/5N2/8/4K3 w - - 0 6");
      s = assignDecks(s, ["card_draw", "card_lock", "knight_to_bishop"], ["card_sabotage"]);
      s = playCard(s, "w", "card_draw", {}, reg);
      assertEq(s.tools.w.length, 4, "Nachziehen erhöht Handgröße auf 4");

      let s2 = loadFEN("4k3/8/8/8/8/5N2/8/4K3 w - - 0 6");
      s2 = assignDecks(s2, ["knight_to_bishop"], []);
      s2 = playCard(s2, "w", "knight_to_bishop", { sq: algToSq("f3") }, reg);
      assertEq(s2.board[algToSq("f3")]?.type, "b", "Springer zu Läufer umgeschult");

      // Keep the game live while testing the lock (bare kings draw immediately).
      let s3 = loadFEN("4k3/8/8/8/8/8/P7/4K3 w - - 0 6");
      s3 = assignDecks(s3, ["card_lock"], ["card_draw"]);
      s3 = playCard(s3, "w", "card_lock", {}, reg);
      s3 = applyMove(s3, findLegalMove(s3, algToSq("e1"), algToSq("e2")), reg);
      assertEq(getCardStatus(s3, "b", "card_draw").reason, "Gesperrt", "Gegner ist gesperrt");
    },
  },
  {
    name: "KI Quiescence Search: Dame schlägt keinen gedeckten Bauern",
    fn() {
      const s = loadFEN("4k3/8/8/3p4/4p3/4Q3/8/4K3 w - - 0 1");
      const move = chooseBestMove(s, "hard");
      assert(move !== null, "KI-Zug darf nicht null sein");
      const isBlunder = move.from === algToSq("e3") && move.to === algToSq("e4");
      assertEq(isBlunder, false, "Schwere KI darf nicht Qxe4 (Damenverlust) spielen");
    },
  },
  {
    name: "Karten-KI Toggle: respektiert aiUseCards true/false",
    fn() {
      const reg = createDefaultToolRegistry();
      registerCardHooks(reg);

      let s = loadFEN("4k3/P7/8/8/8/8/8/4K3 w - - 0 10");
      s = assignDecks(s, ["card_draw", "card_lock"], []);

      const withoutCards = chooseBestAction(s, "hard", reg, { aiUseCards: false });
      assertEq(withoutCards.kind, "move", "Mit aiUseCards:false nur normaler Zug");

      // Run a few times to account for 90% cardUseChance on hard
      let playedCard = false;
      for (let i = 0; i < 8; i++) {
        const res = chooseBestAction(s, "hard", reg, { aiUseCards: true });
        if (res.kind === "card") {
          playedCard = true;
          break;
        }
      }
      assertEq(playedCard, true, "Mit aiUseCards:true setzt KI eine gute Karte ein");
    },
  },
  {
    name: "AI Web Worker Smoke-Test",
    async fn() {
      const s = createInitialState();
      const action = await new Promise((resolve, reject) => {
        const worker = new Worker("../src/engine/ai-worker.js", { type: "module" });
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error("Web Worker Timeout"));
        }, 5000);
        worker.onmessage = (e) => {
          clearTimeout(timer);
          worker.terminate();
          if (e.data?.error) reject(new Error(e.data.error));
          else resolve(e.data?.action);
        };
        worker.onerror = () => {
          clearTimeout(timer);
          worker.terminate();
          reject(new Error("Web Worker Fehler"));
        };
        worker.postMessage({ id: 1, state: s, difficulty: "easy", aiUseCards: false });
      });
      assertEq(action.kind, "move", "Worker liefert Zug");
      assert(action.move !== null, "Worker-Zug nicht null");
    },
  },
  {
    name: "Gewinnkarten-Pool: 12 eindeutige Ziele, 3er-Deal & keine Sofort-Auslösung am Start",
    fn() {
      assertEq(VICTORY_CARD_POOL.length, 12, "12 Gewinnkarten im Pool");
      const ids = new Set(VICTORY_CARD_POOL.map((c) => c.id));
      assertEq(ids.size, 12, "Alle Gewinnkarten-IDs eindeutig");
      const dealt = dealVictoryCards(3);
      assertEq(dealt.length, 3, "3 Gewinnkarten ausgeteilt");
      assertEq(new Set(dealt).size, 3, "Keine Duplikate im 3er-Deal");

      let start = createInitialState();
      start = assignVictoryCards(
        start,
        VICTORY_CARD_POOL.map((c) => c.id),
        VICTORY_CARD_POOL.map((c) => c.id)
      );
      assertEq(checkVictoryCards(start), null, "Keine Gewinnkarte am Spielstart erfüllt");
    },
  },
  {
    name: "Gewinnkarten-Trigger: König des Hügels, Königsmörder, Turm-Belagerung & Dreifach-Schach",
    fn() {
      let s1 = loadFEN("4k3/8/8/8/4K3/8/8/8 w - - 0 1");
      s1 = assignVictoryCards(s1, ["king_of_the_hill"], []);
      assertEq(checkVictoryCards(s1)?.winner, "w", "Weiß gewinnt durch König des Hügels");

      let s2 = loadFEN("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
      s2 = assignVictoryCards(s2, ["queen_hunter"], []);
      s2.captured.w.push("q");
      assertEq(checkVictoryCards(s2)?.card?.id, "queen_hunter", "Weiß gewinnt durch Königsmörder");

      let s3 = loadFEN("4k3/R7/8/8/8/8/8/4K3 w - - 0 1");
      s3 = assignVictoryCards(s3, ["rook_invasion"], []);
      assertEq(checkVictoryCards(s3)?.card?.id, "rook_invasion", "Weiß gewinnt durch Turm-Belagerung");

      let s4 = loadFEN("4k3/8/8/8/8/8/8/4K3 w - - 0 1");
      s4 = assignVictoryCards(s4, ["triple_check"], []);
      s4.victoryStats.checksGiven.w = 3;
      assertEq(checkVictoryCards(s4)?.card?.id, "triple_check", "Weiß gewinnt durch Dreifach-Schach");
    },
  },
  {
    name: "Gewinnkarten-Verteilung: Gemeinsame Gewinnkarten für beide Spieler",
    fn() {
      const shared = dealVictoryCards(3);
      const s = assignVictoryCards(createInitialState(), shared, shared);
      assertEq(JSON.stringify(s.victoryCards.w), JSON.stringify(s.victoryCards.b), "Beide Spieler teilen exakt dieselben 3 Gewinnkarten");
    },
  },
];

export async function runAllTests() {
  const results = [];
  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    const start = performance.now();
    try {
      await t.fn();
      const ms = Math.round(performance.now() - start);
      results.push({ name: t.name, ok: true, ms });
      passed++;
    } catch (err) {
      const ms = Math.round(performance.now() - start);
      results.push({ name: t.name, ok: false, error: err.message, ms });
      failed++;
    }
  }

  return { total: tests.length, passed, failed, results };
}
