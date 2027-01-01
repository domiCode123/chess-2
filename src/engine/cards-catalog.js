/**
 * Declarative catalog of 100 unique Chess 2 bonus/special cards.
 * Every card maps to a concrete, validated handler in src/engine/cards.js.
 */

import { CRAZY_CARDS, EXTRA_REGULAR_CARDS, SECRET_CARDS } from "./cards-catalog-extra.js";

export const CARD_DIFFICULTIES = Object.freeze({
  classic: { id: "classic", label: "Klassik (0 Karten)", count: 0 },
  easy: { id: "easy", label: "Einfach (5 Karten)", count: 5 },
  normal: { id: "normal", label: "Normal (4 Karten)", count: 4 },
  hard: { id: "hard", label: "Schwer (3 Karten)", count: 3 },
});

export const CARD_CATEGORIES = Object.freeze([
  "Alle",
  "Crazy",
  "Chaos",
  "Schutz",
  "Kontrolle",
  "Barriere",
  "Mobilität",
  "Position",
  "Upgrade",
  "Tempo",
]);

function card(id, name, icon, category, kind, targetMode, conditionText, description, rule) {
  return { id, name, icon, category, kind, targetMode, conditionText, description, rule };
}

const BASE_CARDS = [
  // =========================================================================
  // 1. CHAOS (12 Karten) — inkl. „Wilder Westen“
  // =========================================================================
  card(
    "wild_west", "Wilder Westen", "🤠", "Chaos", "move", "none",
    "Ab Zug 2, Springer auf dem Brett",
    "ALLE Springer gehen auf ihre Anfangsposition zurück (oder auf das nächste freie Feld daneben).",
    { type: "global_home", pieceType: "n", minMove: 2 }
  ),
  card(
    "rook_recall_global", "Turm-Heimkehr", "🏰", "Chaos", "move", "none",
    "Ab Zug 3, Turm auf dem Brett",
    "ALLE Türme kehren auf ihre Eck-Startfelder zurück (oder auf das nächste freie Feld).",
    { type: "global_home", pieceType: "r", minMove: 3 }
  ),
  card(
    "bishop_recall_global", "Konzil-Rückruf", "⛪", "Chaos", "move", "none",
    "Ab Zug 3, Läufer auf dem Brett",
    "ALLE Läufer kehren auf ihre Startfelder zurück (oder auf das nächste freie Feld).",
    { type: "global_home", pieceType: "b", minMove: 3 }
  ),
  card(
    "mirror_pawns", "Bauernspiegel", "🪞", "Chaos", "move", "none",
    "Ab Zug 4, nicht im Schach",
    "Spiegelt alle Bauern horizontal (Linie a↔h, b↔g, c↔f, d↔e).",
    { type: "global_board", op: "mirror_pawns", minMove: 4, noCheck: true }
  ),
  card(
    "gravity_left", "Westwind", "🌬", "Chaos", "move", "none",
    "Ab Zug 4, nicht im Schach",
    "Alle Bauern rutschen bis zu 1 Feld nach links (a-Linie), sofern frei.",
    { type: "global_board", op: "gravity_left", minMove: 4, noCheck: true }
  ),
  card(
    "gravity_right", "Ostwind", "💨", "Chaos", "move", "none",
    "Ab Zug 4, nicht im Schach",
    "Alle Bauern rutschen bis zu 1 Feld nach rechts (h-Linie), sofern frei.",
    { type: "global_board", op: "gravity_right", minMove: 4, noCheck: true }
  ),
  card(
    "earthquake", "Erdbeben", "🌋", "Chaos", "move", "none",
    "Ab Zug 6, nicht im Schach",
    "Entfernt alle Barrieren und löscht alle aktiven Schilde und Eisfallen.",
    { type: "global_board", op: "earthquake", minMove: 6, noCheck: true }
  ),
  card(
    "royal_swap_all", "Krönungs-Chaos", "🎭", "Chaos", "move", "none",
    "Ab Zug 8, nicht im Schach",
    "Tauscht die Positionen aller Damen mit dem jeweils nächsten eigenen Springer.",
    { type: "global_board", op: "royal_swap_all", minMove: 8, noCheck: true }
  ),
  card(
    "center_purge", "Zentrums-Sturm", "🌪", "Chaos", "bonus", "none",
    "Ab Zug 5",
    "Entfernt alle Barrieren auf den 4 Zentralfeldern (d4, e4, d5, e5).",
    { type: "global_board", op: "center_purge", minMove: 5 }
  ),
  card(
    "cleanse", "Reinigung", "✨", "Chaos", "bonus", "none",
    "Ab Zug 2",
    "Hebt alle Eisfallen und negativen Effekte auf deinen eigenen Figuren auf.",
    { type: "global_board", op: "cleanse", minMove: 2 }
  ),
  card(
    "shatter_shield", "Schildbrecher", "🔨", "Chaos", "bonus", "none",
    "Ab Zug 3",
    "Zerbricht alle aktiven Schilde auf gegnerischen Figuren.",
    { type: "global_board", op: "shatter_shield", minMove: 3 }
  ),
  card(
    "demolish", "Abrissbirne", "💥", "Chaos", "bonus", "none",
    "Ab Zug 3",
    "Entfernt eine beliebige aktive Feld-Barriere vom Brett.",
    { type: "global_board", op: "demolish", minMove: 3 }
  ),

  // =========================================================================
  // 2. SCHUTZ (12 Karten)
  // =========================================================================
  card(
    "shield", "Schildwall", "🛡", "Schutz", "bonus", "single_square",
    "Im Schach oder ab Zug 3",
    "Eigene Figur (kein König) ist 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", minMove: 3, allowInCheck: true, duration: 2 }
  ),
  card(
    "aegis_pawn", "Bauern-Aegis", "🔰", "Schutz", "bonus", "single_square",
    "Ab Zug 2",
    "Ein eigener Bauer ist 1 gegnerischen Zug lang vor Schlägen geschützt.",
    { type: "shield", minMove: 2, pieces: ["p"], duration: 2 }
  ),
  card(
    "knight_armor", "Ritterrüstung", "🪖", "Schutz", "bonus", "single_square",
    "Ab Zug 2",
    "Ein eigener Springer ist 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", minMove: 2, pieces: ["n"], duration: 2 }
  ),
  card(
    "bishop_ward", "Glaubensschild", "🧿", "Schutz", "bonus", "single_square",
    "Ab Zug 2",
    "Ein eigener Läufer ist 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", minMove: 2, pieces: ["b"], duration: 2 }
  ),
  card(
    "rook_bastion", "Festungsturm", "🧱", "Schutz", "bonus", "single_square",
    "Ab Zug 3",
    "Ein eigener Turm ist 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", minMove: 3, pieces: ["r"], duration: 2 }
  ),
  card(
    "queen_sanctuary", "Damen-Asyl", "👑", "Schutz", "bonus", "single_square",
    "Ab Zug 4",
    "Deine Dame ist 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", minMove: 4, pieces: ["q"], duration: 2 }
  ),
  card(
    "long_shield", "Bollwerk", "🪨", "Schutz", "bonus", "single_square",
    "Ab Zug 6",
    "Eigene Figur (kein König) ist 2 gegnerische Züge lang unverwundbar.",
    { type: "shield", minMove: 6, duration: 4 }
  ),
  card(
    "center_shield", "Zentrums-Wache", "🎯", "Schutz", "bonus", "single_square",
    "Ab Zug 2",
    "Eigene Figur auf den Linien c–f ist 1 gegnerischen Zug lang geschützt.",
    { type: "shield", minMove: 2, files: [2, 3, 4, 5], duration: 2 }
  ),
  card(
    "flank_shield", "Flankenschutz", "🛡", "Schutz", "bonus", "single_square",
    "Ab Zug 2",
    "Eigene Figur auf den Flanken (a, b, g, h) ist 1 Zug lang geschützt.",
    { type: "shield", minMove: 2, files: [0, 1, 6, 7], duration: 2 }
  ),
  card(
    "royal_guard", "Leibgarde", "⚔", "Schutz", "bonus", "none",
    "Ab Zug 3",
    "Schützt alle eigenen Bauern direkt neben deinem König 1 Zug lang.",
    { type: "shield", multi: "royal_guard", minMove: 3, duration: 2 }
  ),
  card(
    "pawn_phalanx", "Phalanx", "🏛", "Schutz", "bonus", "none",
    "Ab Zug 4",
    "Schützt bis zu 3 eigene Bauern in der Brettmitte (Reihe 4/5) 1 Zug lang.",
    { type: "shield", multi: "pawn_phalanx", minMove: 4, duration: 2 }
  ),
  card(
    "last_stand", "Letztes Gefecht", "🔥", "Schutz", "bonus", "none",
    "Bei Material-Rückstand",
    "Schützt deine wertvollste Figur (außer König) 1 gegnerischen Zug lang.",
    { type: "shield", multi: "valuable", behindOnly: true, duration: 2 }
  ),

  // =========================================================================
  // 3. KONTROLLE (12 Karten)
  // =========================================================================
  card(
    "freeze", "Eisfalle", "❄", "Kontrolle", "bonus", "single_square",
    "Ab Zug 5",
    "Gegnerische Figur (kein König) kann im nächsten Zug nicht ziehen.",
    { type: "freeze", minMove: 5, duration: 2 }
  ),
  card(
    "frost_pawn", "Bauernfrost", "🧊", "Kontrolle", "bonus", "single_square",
    "Ab Zug 3",
    "Friert einen gegnerischen Bauern für 1 Zug ein.",
    { type: "freeze", minMove: 3, pieces: ["p"], duration: 2 }
  ),
  card(
    "shackle_knight", "Springer-Fessel", "⛓", "Kontrolle", "bonus", "single_square",
    "Ab Zug 4",
    "Friert einen gegnerischen Springer für 1 Zug ein.",
    { type: "freeze", minMove: 4, pieces: ["n"], duration: 2 }
  ),
  card(
    "silence_bishop", "Läufer-Bann", "🔇", "Kontrolle", "bonus", "single_square",
    "Ab Zug 4",
    "Friert einen gegnerischen Läufer für 1 Zug ein.",
    { type: "freeze", minMove: 4, pieces: ["b"], duration: 2 }
  ),
  card(
    "lock_rook", "Turm-Blockade", "🔒", "Kontrolle", "bonus", "single_square",
    "Ab Zug 5",
    "Friert einen gegnerischen Turm für 1 Zug ein.",
    { type: "freeze", minMove: 5, pieces: ["r"], duration: 2 }
  ),
  card(
    "queen_stun", "Damen-Stasis", "⏸", "Kontrolle", "bonus", "single_square",
    "Ab Zug 7",
    "Friert die gegnerische Dame für 1 Zug ein.",
    { type: "freeze", minMove: 7, pieces: ["q"], duration: 2 }
  ),
  card(
    "deep_freeze", "Permafrost", "🌨", "Kontrolle", "bonus", "single_square",
    "Ab Zug 8",
    "Friert eine gegnerische Figur (kein König) für 2 Züge ein.",
    { type: "freeze", minMove: 8, duration: 4 }
  ),
  card(
    "center_freeze", "Zentrums-Eis", "💠", "Kontrolle", "bonus", "none",
    "Ab Zug 6",
    "Friert alle gegnerischen Figuren auf den Zentralfeldern (c3–f6) 1 Zug lang ein.",
    { type: "freeze", multi: "center", minMove: 6, duration: 2 }
  ),
  card(
    "blizzard", "Blizzard", "🌪", "Kontrolle", "bonus", "none",
    "Ab Zug 7",
    "Friert bis zu 2 gegnerische Bauern für 1 Zug ein.",
    { type: "freeze", multi: "two_pawns", minMove: 7, duration: 2 }
  ),
  card(
    "flank_freeze", "Randfrost", "🥶", "Kontrolle", "bonus", "single_square",
    "Ab Zug 4",
    "Friert eine gegnerische Figur auf den Linien a, b, g oder h ein.",
    { type: "freeze", minMove: 4, files: [0, 1, 6, 7], duration: 2 }
  ),
  card(
    "backrank_freeze", "Grundreihen-Bann", "🛑", "Kontrolle", "bonus", "single_square",
    "Ab Zug 5",
    "Friert eine gegnerische Figur auf ihrer eigenen Grundreihe ein.",
    { type: "freeze", minMove: 5, enemyBackRank: true, duration: 2 }
  ),
  card(
    "heavy_snow", "Schneetreiben", "❄", "Kontrolle", "bonus", "single_square",
    "Ab Zug 4",
    "Friert eine beliebige Figur des Gegners auf Reihe 3–6 ein.",
    { type: "freeze", minMove: 4, rows: [2, 3, 4, 5], duration: 2 }
  ),

  // =========================================================================
  // 4. BARRIERE (10 Karten)
  // =========================================================================
  card(
    "wall", "Feld-Barriere", "🧱", "Barriere", "bonus", "single_square",
    "Ab Zug 4 (Reihe 3–6)",
    "Blockiert ein leeres Mittelfeld 1 gegnerischen Zug lang.",
    { type: "wall", minMove: 4, rows: [2, 3, 4, 5], duration: 2 }
  ),
  card(
    "early_wall", "Schnellmauer", "🚧", "Barriere", "bonus", "single_square",
    "Ab Zug 2 (Reihe 3–6)",
    "Errichtet früh eine Barriere auf einem leeren Feld in Reihe 3–6.",
    { type: "wall", minMove: 2, rows: [2, 3, 4, 5], duration: 2 }
  ),
  card(
    "iron_wall", "Eisenmauer", "🔩", "Barriere", "bonus", "single_square",
    "Ab Zug 6 (Reihe 3–6)",
    "Blockiert ein leeres Mittelfeld 2 gegnerische Züge lang.",
    { type: "wall", minMove: 6, rows: [2, 3, 4, 5], duration: 4 }
  ),
  card(
    "center_wall", "Zentrums-Sperre", "⛔", "Barriere", "bonus", "single_square",
    "Ab Zug 3 (d4/e4/d5/e5)",
    "Sperrt ein leeres Zentralfeld (d4, e4, d5 oder e5) für 1 Zug.",
    { type: "wall", minMove: 3, rows: [3, 4], files: [3, 4], duration: 2 }
  ),
  card(
    "flank_wall", "Seitenwall", "🪵", "Barriere", "bonus", "single_square",
    "Ab Zug 3 (a, b, g, h)",
    "Blockiert ein leeres Flankenfeld in Reihe 3–6 für 1 Zug.",
    { type: "wall", minMove: 3, rows: [2, 3, 4, 5], files: [0, 1, 6, 7], duration: 2 }
  ),
  card(
    "twin_wall", "Doppelmauer", "🏗", "Barriere", "bonus", "none",
    "Ab Zug 6",
    "Setzt automatisch 2 Barrieren auf freie Felder nahe der Brettmitte.",
    { type: "wall", multi: "twin_center", minMove: 6, duration: 2 }
  ),
  card(
    "king_bunker", "Königsbunker", "🛡", "Barriere", "bonus", "none",
    "Ab Zug 5",
    "Setzt eine Barriere auf ein freies Feld vor deinem König.",
    { type: "wall", multi: "king_front", minMove: 5, duration: 2 }
  ),
  card(
    "diagonal_block", "Diagonalsperre", "📐", "Barriere", "bonus", "single_square",
    "Ab Zug 3 (Reihe 4/5)",
    "Blockiert ein leeres Feld in Reihe 4 oder 5 für 1 Zug.",
    { type: "wall", minMove: 3, rows: [3, 4], duration: 2 }
  ),
  card(
    "trench", "Schützengraben", "🕳", "Barriere", "bonus", "single_square",
    "Ab Zug 4 (Linien c–f)",
    "Blockiert ein leeres Feld in den mittleren Linien (c–f) für 1 Zug.",
    { type: "wall", minMove: 4, rows: [2, 3, 4, 5], files: [2, 3, 4, 5], duration: 2 }
  ),
  card(
    "gatehouse", "Torhaus", "🚪", "Barriere", "bonus", "single_square",
    "Ab Zug 4 (Reihe 2–7)",
    "Blockiert ein beliebiges leeres Feld auf Reihe 2–7 für 1 Zug.",
    { type: "wall", minMove: 4, rows: [1, 2, 3, 4, 5, 6], duration: 2 }
  ),

  // =========================================================================
  // 5. MOBILITÄT (14 Karten)
  // =========================================================================
  card(
    "knight_step", "Geister-Sprung", "♞", "Mobilität", "bonus", "single_square",
    "Nicht im Schach",
    "Eigener Bauer, Läufer oder Turm zieht diesen Zug auch wie ein Springer.",
    { type: "boost", boostType: "knight", pieces: ["p", "b", "r"], noCheck: true }
  ),
  card(
    "king_leap", "Königssprung", "🦘", "Mobilität", "bonus", "single_square",
    "Ab Zug 4, nicht im Schach",
    "Dein König kann diesen Zug einmalig auch wie ein Springer ziehen.",
    { type: "boost", boostType: "knight", pieces: ["k"], minMove: 4, noCheck: true }
  ),
  card(
    "queen_hop", "Damen-Sprung", "🦅", "Mobilität", "bonus", "single_square",
    "Ab Zug 5, nicht im Schach",
    "Deine Dame kann diesen Zug einmalig auch wie ein Springer springen.",
    { type: "boost", boostType: "knight", pieces: ["q"], minMove: 5, noCheck: true }
  ),
  card(
    "pawn_sidestep", "Bauer-Seitwärtsschritt", "↔", "Mobilität", "bonus", "single_square",
    "Nicht im Schach",
    "Ein eigener Bauer darf diesen Zug 1 Feld seitlich auf ein freies Feld ziehen.",
    { type: "boost", boostType: "pawn_side", pieces: ["p"], noCheck: true }
  ),
  card(
    "pawn_retreat", "Rückzugs-Bauer", "↙", "Mobilität", "bonus", "single_square",
    "Ab Zug 2, nicht im Schach",
    "Ein eigener Bauer darf diesen Zug 1 Feld rückwärts auf ein freies Feld ziehen.",
    { type: "boost", boostType: "pawn_back", pieces: ["p"], minMove: 2, noCheck: true }
  ),
  card(
    "rook_diagonal", "Turm-Diagonale", "↗", "Mobilität", "bonus", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Ein eigener Turm darf diesen Zug auch 1 Feld diagonal ziehen/schlagen.",
    { type: "boost", boostType: "diag1", pieces: ["r"], minMove: 3, noCheck: true }
  ),
  card(
    "bishop_ortho", "Läufer-Schritt", "➕", "Mobilität", "bonus", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Ein eigener Läufer darf diesen Zug auch 1 Feld geradeaus/seitlich ziehen.",
    { type: "boost", boostType: "ortho1", pieces: ["b"], minMove: 3, noCheck: true }
  ),
  card(
    "knight_step1", "Springer-Tritt", "👣", "Mobilität", "bonus", "single_square",
    "Ab Zug 2, nicht im Schach",
    "Ein eigener Springer darf diesen Zug auch 1 Feld orthogonal ziehen.",
    { type: "boost", boostType: "ortho1", pieces: ["n"], minMove: 2, noCheck: true }
  ),
  card(
    "knight_diag1", "Springer-Gleit", "🪽", "Mobilität", "bonus", "single_square",
    "Ab Zug 2, nicht im Schach",
    "Ein eigener Springer darf diesen Zug auch 1 Feld diagonal ziehen.",
    { type: "boost", boostType: "diag1", pieces: ["n"], minMove: 2, noCheck: true }
  ),
  card(
    "king_march", "Königsmarsch", "🚶", "Mobilität", "bonus", "single_square",
    "Ab Zug 6, nicht im Schach",
    "Dein König darf diesen Zug 2 Felder geradeaus/seitlich ziehen (wenn frei).",
    { type: "boost", boostType: "king_march", pieces: ["k"], minMove: 6, noCheck: true }
  ),
  card(
    "camel_rider", "Kamelreiter", "🐪", "Mobilität", "bonus", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Ein eigener Springer zieht diesen Zug zusätzlich im 3×1-Kamelsprung.",
    { type: "boost", boostType: "camel", pieces: ["n"], minMove: 3, noCheck: true }
  ),
  card(
    "rook_leap", "Turmsprung", "☄", "Mobilität", "bonus", "single_square",
    "Ab Zug 4, nicht im Schach",
    "Ein eigener Turm darf diesen Zug auch 2 Felder diagonal springen.",
    { type: "boost", boostType: "diag_jump2", pieces: ["r"], minMove: 4, noCheck: true }
  ),
  card(
    "pawn_ghost", "Geisterbauer", "👻", "Mobilität", "bonus", "single_square",
    "Ab Zug 2, nicht im Schach",
    "Ein eigener Bauer darf diesen Zug auch 1 Feld diagonal vorwärts ziehen (frei).",
    { type: "boost", boostType: "ghost_pawn", pieces: ["p"], minMove: 2, noCheck: true }
  ),
  card(
    "all_round_pawn", "Pionier", "🧭", "Mobilität", "bonus", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Ein eigener Bauer darf diesen Zug 1 Feld in jede freie Richtung ziehen.",
    { type: "boost", boostType: "pawn_omni", pieces: ["p"], minMove: 3, noCheck: true }
  ),

  // =========================================================================
  // 6. POSITION (14 Karten)
  // =========================================================================
  card(
    "pawn_sprint", "Bauernsprint", "⚡", "Position", "move", "single_square",
    "Freie Strecke bis vor die letzte Reihe",
    "Ein eigener Bauer sprintet 2 Felder vorwärts (beendet deinen Zug).",
    { type: "pawn_sprint" }
  ),
  card(
    "swap_allies", "Positionstausch", "⇄", "Position", "move", "two_own_pieces",
    "Ab Zug 4, nicht im Schach",
    "Tausche 2 eigene Figuren (kein König, beendet deinen Zug).",
    { type: "swap", minMove: 4, noCheck: true }
  ),
  card(
    "knight_swap", "Rittertausch", "🐴", "Position", "move", "two_own_pieces",
    "Ab Zug 3, nicht im Schach",
    "Tausche einen eigenen Springer mit einer anderen eigenen Figur (kein König).",
    { type: "swap", minMove: 3, noCheck: true, requireType: "n" }
  ),
  card(
    "rook_swap", "Turmtausch", "🏰", "Position", "move", "two_own_pieces",
    "Ab Zug 4, nicht im Schach",
    "Tausche einen eigenen Turm mit einer anderen eigenen Figur (kein König).",
    { type: "swap", minMove: 4, noCheck: true, requireType: "r" }
  ),
  card(
    "bishop_swap", "Läufertausch", "⛪", "Position", "move", "two_own_pieces",
    "Ab Zug 3, nicht im Schach",
    "Tausche einen eigenen Läufer mit einer anderen eigenen Figur (kein König).",
    { type: "swap", minMove: 3, noCheck: true, requireType: "b" }
  ),
  card(
    "pawn_swap", "Bauernkette", "🔗", "Position", "move", "two_own_pieces",
    "Ab Zug 2, nicht im Schach",
    "Tausche 2 eigene Bauern auf dem Brett miteinander.",
    { type: "swap", minMove: 2, noCheck: true, onlyTypes: ["p"] }
  ),
  card(
    "knight_home", "Stallrückkehr", "🏡", "Position", "move", "single_square",
    "Eigener Springer unterwegs",
    "Ein eigener Springer kehrt sofort auf sein Startfeld zurück (oder daneben).",
    { type: "piece_home", pieceType: "n" }
  ),
  card(
    "rook_corner", "Turm-Heimzug", "🧱", "Position", "move", "single_square",
    "Eigener Turm unterwegs",
    "Ein eigener Turm kehrt auf eine freie Ecke deiner Grundreihe zurück.",
    { type: "piece_home", pieceType: "r" }
  ),
  card(
    "bishop_home", "Kloster-Rückkehr", "🕯", "Position", "move", "single_square",
    "Eigener Läufer unterwegs",
    "Ein eigener Läufer kehrt auf sein Startfeld zurück (oder daneben).",
    { type: "piece_home", pieceType: "b" }
  ),
  card(
    "queen_retreat", "Damen-Rückzug", "↩", "Position", "move", "single_square",
    "Eigene Dame unterwegs",
    "Deine Dame zieht sich auf d1/d8 zurück (oder das nächste freie Feld).",
    { type: "piece_home", pieceType: "q" }
  ),
  card(
    "king_evac", "Notfall-Evakuierung", "🚁", "Position", "move", "none",
    "Im Schach",
    "Setzt deinen König sofort auf ein sicheres, freies Nachbarfeld (falls vorhanden).",
    { type: "king_evac" }
  ),
  card(
    "tactical_retreat", "Taktischer Rückzug", "⏪", "Position", "move", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Bewegt eine eigene Figur (kein König) 1 Feld rückwärts auf ein freies Feld.",
    { type: "nudge", target: "own", dr: 1, dc: 0, minMove: 3, noCheck: true }
  ),
  card(
    "enemy_nudge", "Rückstoß", "🤜", "Position", "move", "single_square",
    "Ab Zug 4, nicht im Schach",
    "Schiebt einen gegnerischen Bauern 1 Feld zurück auf ein freies Feld.",
    { type: "nudge", target: "enemy", pieces: ["p"], dr: -1, dc: 0, minMove: 4, noCheck: true }
  ),
  card(
    "flank_shift", "Seitenwechsel", "↪", "Position", "move", "single_square",
    "Ab Zug 3, nicht im Schach",
    "Schiebt eine eigene Figur 1 Feld seitlich auf ein freies Feld.",
    { type: "nudge", target: "own", dr: 0, dc: 1, minMove: 3, noCheck: true }
  ),

  // =========================================================================
  // 7. UPGRADE & RÜCKRUF (14 Karten)
  // =========================================================================
  card(
    "promote_pawn", "Feld-Beförderung", "⬆", "Upgrade", "move", "single_square",
    "Bauer auf Reihe 6 oder 7",
    "Wandle einen eigenen Bauern direkt in einen Springer um.",
    { type: "promote_in_place", toType: "n", rankOffset: [1, 2] }
  ),
  card(
    "bishop_promote", "Weihe", "✨", "Upgrade", "move", "single_square",
    "Bauer auf Reihe 6 oder 7",
    "Wandle einen eigenen Bauern direkt in einen Läufer um.",
    { type: "promote_in_place", toType: "b", rankOffset: [1, 2] }
  ),
  card(
    "rook_promote", "Turmbau", "🏛", "Upgrade", "move", "single_square",
    "Bauer auf Reihe 7",
    "Wandle einen eigenen Bauern auf der 7. Reihe direkt in einen Turm um.",
    { type: "promote_in_place", toType: "r", rankOffset: [1] }
  ),
  card(
    "knight_to_bishop", "Umschulung: Läufer", "🔁", "Upgrade", "move", "single_square",
    "Ab Zug 4, eigener Springer",
    "Verwandelt einen eigenen Springer in einen Läufer.",
    { type: "convert", fromType: "n", toType: "b", minMove: 4 }
  ),
  card(
    "bishop_to_knight", "Umschulung: Springer", "🔄", "Upgrade", "move", "single_square",
    "Ab Zug 4, eigener Läufer",
    "Verwandelt einen eigenen Läufer in einen Springer.",
    { type: "convert", fromType: "b", toType: "n", minMove: 4 }
  ),
  card(
    "rook_split_pawn", "Abspaltung", "🪓", "Upgrade", "move", "single_square",
    "Ab Zug 6, eigener Turm",
    "Verwandelt einen eigenen Turm in einen Läufer + ruft einen Bauern zurück (falls frei).",
    { type: "rook_split", minMove: 6 }
  ),
  card(
    "queen_to_rook", "Opfer-Taktik", "⚖", "Upgrade", "bonus", "none",
    "Ab Zug 6, eigene Dame",
    "Verwandelt deine Dame in einen Turm und zieht 2 neue Zufallskarten.",
    { type: "sacrifice_draw", minMove: 6, drawCount: 2 }
  ),
  card(
    "demote_enemy", "Degradierung", "⬇", "Upgrade", "move", "single_square",
    "Ab Zug 10, Rückstand ≥ 3",
    "Verwandelt einen gegnerischen Springer/Läufer in einen Bauern.",
    { type: "demote_enemy", minMove: 10, minDeficit: 300 }
  ),
  card(
    "recall", "Rückruf", "↺", "Upgrade", "move", "single_square",
    "Material-Rückstand",
    "Hole einen geschlagenen Bauer/Springer/Läufer auf die Grundreihe zurück.",
    { type: "recall", types: ["b", "n", "p"], behindOnly: true }
  ),
  card(
    "pawn_reinforce", "Rekrut", "🪖", "Upgrade", "move", "single_square",
    "Ab Zug 5, Bauer verloren",
    "Ruft einen verlorenen eigenen Bauern auf deine 2. Reihe zurück.",
    { type: "recall", types: ["p"], minMove: 5, pawnRank: true }
  ),
  card(
    "knight_reinforce", "Kavallerie-Ruf", "🐎", "Upgrade", "move", "single_square",
    "Ab Zug 6, Springer verloren",
    "Ruft einen verlorenen eigenen Springer auf deine Grundreihe zurück.",
    { type: "recall", types: ["n"], minMove: 6 }
  ),
  card(
    "bishop_reinforce", "Bischofs-Ruf", "⛪", "Upgrade", "move", "single_square",
    "Ab Zug 6, Läufer verloren",
    "Ruft einen verlorenen eigenen Läufer auf deine Grundreihe zurück.",
    { type: "recall", types: ["b"], minMove: 6 }
  ),
  card(
    "rook_reinforce", "Entsatz", "🚨", "Upgrade", "move", "single_square",
    "Rückstand & Turm verloren",
    "Ruft einen verlorenen eigenen Turm auf deine Grundreihe zurück.",
    { type: "recall", types: ["r"], behindOnly: true }
  ),
  card(
    "pawn_clone", "Doppelgänger", "👥", "Upgrade", "move", "single_square",
    "Ab Zug 7, ≤ 5 Bauern",
    "Erschafft einen neuen Bauern auf einem freien Feld deiner 2. Reihe.",
    { type: "spawn_pawn", minMove: 7, maxOwnPawns: 5 }
  ),

  // =========================================================================
  // 8. TEMPO & META (12 Karten)
  // =========================================================================
  card(
    "extra_tempo", "Doppelzug", "⏩", "Tempo", "bonus", "none",
    "Ab Zug 8, nicht im Schach",
    "Nach deinem nächsten ruhigen Zug (kein Schlag/Schach) bleibst du dran.",
    { type: "tempo", minMove: 8, noCheck: true }
  ),
  card(
    "opening_rush", "Eröffnungs-Sprint", "🚀", "Tempo", "bonus", "none",
    "Zug 2–5, nicht im Schach",
    "Nach deinem nächsten ruhigen Bauernzug bleibst du am Zug.",
    { type: "tempo", minMove: 2, maxMove: 5, filterPiece: "p", noCheck: true }
  ),
  card(
    "knight_tempo", "Springer-Momentum", "⚡", "Tempo", "bonus", "none",
    "Ab Zug 4, nicht im Schach",
    "Nach deinem nächsten ruhigen Springerzug bleibst du am Zug.",
    { type: "tempo", minMove: 4, filterPiece: "n", noCheck: true }
  ),
  card(
    "bishop_tempo", "Läufer-Momentum", "🌠", "Tempo", "bonus", "none",
    "Ab Zug 4, nicht im Schach",
    "Nach deinem nächsten ruhigen Läuferzug bleibst du am Zug.",
    { type: "tempo", minMove: 4, filterPiece: "b", noCheck: true }
  ),
  card(
    "rook_tempo", "Turm-Momentum", "🔥", "Tempo", "bonus", "none",
    "Ab Zug 6, nicht im Schach",
    "Nach deinem nächsten ruhigen Turmzug bleibst du am Zug.",
    { type: "tempo", minMove: 6, filterPiece: "r", noCheck: true }
  ),
  card(
    "endgame_surge", "Endspiel-Schub", "🏁", "Tempo", "bonus", "none",
    "Ab Zug 20, nicht im Schach",
    "Nach deinem nächsten ruhigen Zug im Endspiel bleibst du dran.",
    { type: "tempo", minMove: 20, noCheck: true }
  ),
  card(
    "card_draw", "Nachziehen", "🃏", "Tempo", "bonus", "none",
    "Ab Zug 3",
    "Zieht sofort 1 neue zufällige Karte auf deine Hand.",
    { type: "draw", count: 1, minMove: 3 }
  ),
  card(
    "double_draw", "Glücksgriff", "🎰", "Tempo", "bonus", "none",
    "Ab Zug 7, Rückstand",
    "Zieht sofort 2 neue zufällige Karten auf deine Hand.",
    { type: "draw", count: 2, minMove: 7, behindOnly: true }
  ),
  card(
    "card_refresh", "Reaktivierung", "♻", "Tempo", "bonus", "none",
    "Mind. 1 benutzte Karte",
    "Reaktiviert eine deiner bereits benutzten Karten zufällig.",
    { type: "refresh_one" }
  ),
  card(
    "card_sabotage", "Sabotage", "💣", "Tempo", "bonus", "none",
    "Ab Zug 5",
    "Entfernt zufällig 1 unbenutzte Karte aus der Hand des Gegners.",
    { type: "sabotage", minMove: 5 }
  ),
  card(
    "card_lock", "Kartensperre", "🔐", "Tempo", "bonus", "none",
    "Ab Zug 4",
    "Der Gegner darf im nächsten Zug keine Spezial-Karte spielen.",
    { type: "card_lock", minMove: 4, duration: 2 }
  ),
  card(
    "clock_bonus", "Zeitbonus", "⏱", "Tempo", "bonus", "none",
    "Ab Zug 2",
    "Gibt dir sofort +30 Sekunden auf der Schachuhr (falls aktiv).",
    { type: "clock_bonus", minMove: 2, seconds: 30 }
  ),
];

export const CARD_POOL = Object.freeze([
  ...BASE_CARDS,
  ...EXTRA_REGULAR_CARDS,
  ...CRAZY_CARDS,
  ...SECRET_CARDS,
]);
