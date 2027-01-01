/**
 * Additional Chess 2 cards:
 * - 13 ultra-strong rainbow "Crazy" cards (CRAZY_CARDS)
 * - 91 additional regular cards across all 8 categories (EXTRA_REGULAR_CARDS)
 */

function card(id, name, icon, category, kind, targetMode, conditionText, description, rule) {
  return { id, name, icon, category, kind, targetMode, conditionText, description, rule };
}

export const CRAZY_CARDS = Object.freeze([
  card(
    "crazy_queen_coronation", "Sofort-Krönung", "👑", "Crazy", "move", "single_square",
    "Eigener Bauer auf dem Brett",
    "Verwandelt einen beliebigen eigenen Bauern SOFORT in eine Dame.",
    { type: "promote_any_queen" }
  ),
  card(
    "crazy_double_queen", "Zwillings-Dame", "💎", "Crazy", "move", "single_square",
    "Ab Zug 6, freies Grundreihenfeld",
    "Beschwört eine zusätzliche Dame auf einem freien Feld deiner Grundreihe.",
    { type: "spawn_queen", minMove: 6 }
  ),
  card(
    "crazy_meteor", "Meteoriteneinschlag", "☄", "Crazy", "move", "single_square",
    "Ab Zug 5, gegn. Figur (nicht K/D)",
    "Entfernt eine gegnerische Figur (außer König & Dame) sofort vom Brett.",
    { type: "destroy_enemy", minMove: 5 }
  ),
  card(
    "crazy_time_stop", "Zeitstopp", "⏳", "Crazy", "bonus", "none",
    "Ab Zug 6",
    "Friert ALLE gegnerischen Figuren (außer König) für 1 Zug komplett ein.",
    { type: "freeze", multi: "all", minMove: 6, duration: 2 }
  ),
  card(
    "crazy_divine_aegis", "Götterschild", "🌟", "Crazy", "bonus", "none",
    "Ab Zug 4",
    "Macht ALLE deine Figuren (außer König) 1 gegnerischen Zug lang unverwundbar.",
    { type: "shield", multi: "all", minMove: 4, duration: 2 }
  ),
  card(
    "crazy_supernova", "Supernova", "💥", "Crazy", "move", "none",
    "Ab Zug 5, nicht im Schach",
    "Sprengt alle gegnerischen Bauern auf Reihe 4 und 5 sofort vom Brett.",
    { type: "global_board", op: "supernova", minMove: 5, noCheck: true }
  ),
  card(
    "crazy_royal_swap", "Thronraub", "🦹", "Crazy", "move", "single_square",
    "Ab Zug 6, gegn. Springer/Läufer",
    "Bekehrt einen gegnerischen Springer oder Läufer sofort zu deiner Farbe.",
    { type: "steal_piece", minMove: 6 }
  ),
  card(
    "crazy_phoenix", "Phönix-Auferstehung", "🔥", "Crazy", "move", "single_square",
    "Figur verloren & Grundreihe frei",
    "Holt deine wertvollste verlorene Figur (inkl. Dame!) auf die Grundreihe zurück.",
    { type: "recall", types: ["q", "r", "b", "n", "p"] }
  ),
  card(
    "crazy_knight_army", "Kavallerie-Sturm", "🦄", "Crazy", "bonus", "none",
    "Ab Zug 3, nicht im Schach",
    "ALLE deine Figuren (außer König) dürfen diesen Zug auch wie Springer springen.",
    { type: "boost_all_knight", minMove: 3, noCheck: true }
  ),
  card(
    "crazy_fortress_ring", "Festungsring", "🛡", "Crazy", "bonus", "none",
    "Ab Zug 4",
    "Umgibt deinen König auf allen freien Nachbarfeldern mit Barrieren (2 Züge).",
    { type: "wall", multi: "king_ring", minMove: 4, duration: 4 }
  ),
  card(
    "crazy_triple_draw", "Karten-Overdrive", "🌈", "Crazy", "bonus", "none",
    "Ab Zug 2",
    "Zieht 3 zufällige Bonuskarten UND du darfst diesen Zug sofort noch eine spielen.",
    { type: "overdrive_draw", count: 3, minMove: 2 }
  ),
  card(
    "crazy_apocalypse_swap", "Dimensionsriss", "🌀", "Crazy", "move", "none",
    "Ab Zug 7, nicht im Schach",
    "Spiegelt alle Leicht-/Schwerfiguren vertikal über die Brettmitte (Reihe 1↔8).",
    { type: "global_board", op: "dimensions_rift", minMove: 7, noCheck: true }
  ),
  card(
    "crazy_nuke", "Atombombe", "☢", "Crazy", "move", "none",
    "Ab Zug 4, nicht im Schach",
    "Verwandelt pro Spieler bis zu 3 zufällige Figuren (ohne König) in zufällige andere Figuren.",
    { type: "global_board", op: "nuke", minMove: 4, noCheck: true }
  ),
]);

export const SECRET_CARDS = Object.freeze([
  card(
    "secret_eclipse", "Sonnenfinsternis", "🌑", "Secret", "bonus", "none",
    "Ab Zug 3",
    "Friert bis zu 2 gegnerische Figuren ein UND schützt bis zu 2 eigene Figuren (2 Züge).",
    { type: "secret_eclipse", minMove: 3, duration: 4 }
  ),
  card(
    "secret_phantom_queen", "Phantom-Dame", "👻", "Secret", "bonus", "none",
    "Nicht im Schach",
    "Deine stärkste Figur (außer König) darf diesen Zug zusätzlich wie Springer & Kamel ziehen.",
    { type: "secret_phantom", noCheck: true }
  ),
  card(
    "secret_time_warp", "Zeitschleife", "🌀", "Secret", "bonus", "none",
    "Ab Zug 2, nicht im Schach",
    "Du bleibst nach deinem nächsten ruhigen Zug dran UND ziehst sofort 1 neue Bonuskarte.",
    { type: "secret_time_warp", minMove: 2, noCheck: true }
  ),
  card(
    "secret_golden_pawn", "Goldener Bauer", "✨", "Secret", "move", "single_square",
    "Eigener Bauer auf dem Brett",
    "Verwandelt 1 eigenen Bauern sofort in eine geschützte Dame (1 Zug Schild).",
    { type: "secret_golden_pawn" }
  ),
  card(
    "secret_mirror_realm", "Spiegelwelt", "🪞", "Secret", "move", "none",
    "Ab Zug 3, nicht im Schach",
    "Spiegelt ALLE Figuren (außer Königen) horizontal über die Brettmitte (a↔h).",
    { type: "secret_mirror_all", minMove: 3, noCheck: true }
  ),
  card(
    "secret_midas_touch", "Midas-Berührung", "👑", "Secret", "move", "single_square",
    "Ab Zug 5, gegn. Turm/Läufer",
    "Verwandelt einen gegnerischen Turm oder Läufer sofort in einen Bauern.",
    { type: "secret_midas", minMove: 5 }
  ),
  card(
    "secret_shadow_clone", "Schattenklon", "👥", "Secret", "move", "single_square",
    "Ab Zug 4, eigener Springer/Läufer",
    "Klont 1 eigenen Springer oder Läufer auf das nächste freie Nachbarfeld.",
    { type: "secret_clone", minMove: 4 }
  ),
  card(
    "secret_void_wall", "Leeren-Mauer", "🕳", "Secret", "bonus", "none",
    "Ab Zug 3",
    "Errichtet automatisch bis zu 4 Barrieren auf freien Feldern der Reihen 4 & 5 (1 Zug).",
    { type: "secret_void_wall", minMove: 3, duration: 2 }
  ),
  card(
    "secret_royal_swap_kings", "Blitz-Rochade", "⚡", "Secret", "move", "single_square",
    "Nicht im Schach, eigener Turm",
    "Tauscht deinen König sofort mit einem beliebigen eigenen Turm (sofern sicher).",
    { type: "secret_hyper_castle", noCheck: true }
  ),
  card(
    "secret_jackpot", "Jackpot", "🎰", "Secret", "bonus", "none",
    "Ab Zug 2",
    "Zieht 2 Bonuskarten + 1 Crazy-Karte UND du darfst sofort noch eine Karte spielen.",
    { type: "secret_jackpot", minMove: 2 }
  ),
]);

export const EXTRA_REGULAR_CARDS = Object.freeze([
  // =========================================================================
  // CHAOS +11
  // =========================================================================
  card("chaos_wind_2", "Böe West", "🍃", "Chaos", "move", "none", "Ab Zug 5, nicht im Schach", "Alle Bauern rutschen bis zu 1 Feld nach links (a-Linie).", { type: "global_board", op: "gravity_left", minMove: 5, noCheck: true }),
  card("chaos_wind_e2", "Böe Ost", "🍂", "Chaos", "move", "none", "Ab Zug 5, nicht im Schach", "Alle Bauern rutschen bis zu 1 Feld nach rechts (h-Linie).", { type: "global_board", op: "gravity_right", minMove: 5, noCheck: true }),
  card("chaos_quake_late", "Nachbeben", "🪨", "Chaos", "move", "none", "Ab Zug 10, nicht im Schach", "Löscht alle Barrieren, Schilde und Eisfallen vom gesamten Brett.", { type: "global_board", op: "earthquake", minMove: 10, noCheck: true }),
  card("chaos_cleanse_fast", "Entfrostung", "☀", "Chaos", "bonus", "none", "Ab Zug 1", "Taut sofort alle deine eingefrorenen Figuren wieder auf.", { type: "global_board", op: "cleanse", minMove: 1 }),
  card("chaos_shatter_2", "Rammbock", "🪓", "Chaos", "bonus", "none", "Ab Zug 4", "Zerbricht alle aktiven Schilde des Gegners sofort.", { type: "global_board", op: "shatter_shield", minMove: 4 }),
  card("chaos_demolish_2", "Sprengladung", "🧨", "Chaos", "bonus", "none", "Ab Zug 4", "Entfernt eine aktive Barriere sofort vom Brett.", { type: "global_board", op: "demolish", minMove: 4 }),
  card("chaos_center_clear", "Freie Mitte", "🌪", "Chaos", "bonus", "none", "Ab Zug 3", "Entfernt Barrieren auf den Zentralfeldern d4, e4, d5, e5.", { type: "global_board", op: "center_purge", minMove: 3 }),
  card("chaos_mirror_2", "Spiegelbild", "🔮", "Chaos", "move", "none", "Ab Zug 7, nicht im Schach", "Spiegelt alle Bauern auf dem Brett horizontal.", { type: "global_board", op: "mirror_pawns", minMove: 7, noCheck: true }),
  card("chaos_knights_2", "Rodeo", "🐎", "Chaos", "move", "none", "Ab Zug 5, Springer auf Brett", "ALLE Springer kehren auf ihre Startfelder zurück (oder daneben).", { type: "global_home", pieceType: "n", minMove: 5 }),
  card("chaos_rooks_2", "Burgen-Ruf", "🏯", "Chaos", "move", "none", "Ab Zug 6, Turm auf Brett", "ALLE Türme kehren auf ihre Startecken zurück (oder daneben).", { type: "global_home", pieceType: "r", minMove: 6 }),
  card("chaos_bishops_2", "Pilgerzug", "🕊", "Chaos", "move", "none", "Ab Zug 6, Läufer auf Brett", "ALLE Läufer kehren auf ihre Startfelder zurück (oder daneben).", { type: "global_home", pieceType: "b", minMove: 6 }),
  card("waddles_penguin", "Waddles der Pinguin", "🐧", "Chaos", "bonus", "single_square", "Ab Zug 3", "Friert 1 gegnerische Figur (kein König) 1 Zug lang ein und lässt sie 1 Feld übers Eis rutschen (falls frei).", { type: "waddles", minMove: 3, duration: 2 }),
  card("coin_flip", "Coin Flip", "🪙", "Chaos", "bonus", "none", "Ab Zug 3", "50/50 Münzwurf: Kopf = du ziehst 2 Bonuskarten, Zahl = der Gegner zieht 1 Bonuskarte.", { type: "coin_flip", minMove: 3 }),
  card("french_revolution", "Französische Revolution", "🇫🇷", "Chaos", "move", "none", "Ab Zug 5, nicht im Schach", "Stürzt alle ungeschützten Damen beider Seiten zu Bauern (auf Grundreihe zu Springern) und lässt alle freien eigenen Bauern 1 Feld vorrücken.", { type: "french_revolution", minMove: 5, noCheck: true }),

  // =========================================================================
  // SCHUTZ +11
  // =========================================================================
  card("shield_iron_pawn", "Eisenbauer", "🪖", "Schutz", "bonus", "single_square", "Ab Zug 4", "Ein eigener Bauer ist 2 gegnerische Züge lang unverwundbar.", { type: "shield", minMove: 4, pieces: ["p"], duration: 4 }),
  card("shield_steel_knight", "Stahlhengst", "🛡", "Schutz", "bonus", "single_square", "Ab Zug 5", "Ein eigener Springer ist 2 gegnerische Züge lang unverwundbar.", { type: "shield", minMove: 5, pieces: ["n"], duration: 4 }),
  card("shield_holy_bishop", "Heiligenschein", "😇", "Schutz", "bonus", "single_square", "Ab Zug 5", "Ein eigener Läufer ist 2 gegnerische Züge lang unverwundbar.", { type: "shield", minMove: 5, pieces: ["b"], duration: 4 }),
  card("shield_citadel", "Zitadelle", "🏰", "Schutz", "bonus", "single_square", "Ab Zug 6", "Ein eigener Turm ist 2 gegnerische Züge lang unverwundbar.", { type: "shield", minMove: 6, pieces: ["r"], duration: 4 }),
  card("shield_minor", "Knappen-Wache", "🔰", "Schutz", "bonus", "single_square", "Ab Zug 2", "Schützt einen eigenen Springer oder Läufer für 1 Zug.", { type: "shield", minMove: 2, pieces: ["n", "b"], duration: 2 }),
  card("shield_heavy", "Riesenwall", "🪨", "Schutz", "bonus", "single_square", "Ab Zug 4", "Schützt einen eigenen Turm oder deine Dame für 1 Zug.", { type: "shield", minMove: 4, pieces: ["r", "q"], duration: 2 }),
  card("shield_check_save", "Not-Schild", "🚨", "Schutz", "bonus", "single_square", "Im Schach oder ab Zug 5", "Schützt eine beliebige eigene Figur (kein König) für 1 Zug.", { type: "shield", minMove: 5, allowInCheck: true, duration: 2 }),
  card("shield_phalanx_2", "Schildwall-Mitte", "⚔", "Schutz", "bonus", "none", "Ab Zug 6", "Schützt bis zu 3 eigene Bauern auf Reihe 4 oder 5 für 2 Züge.", { type: "shield", multi: "pawn_phalanx", minMove: 6, duration: 4 }),
  card("shield_guard_2", "Palastwache", "💂", "Schutz", "bonus", "none", "Ab Zug 5", "Schützt alle eigenen Bauern direkt neben deinem König für 2 Züge.", { type: "shield", multi: "royal_guard", minMove: 5, duration: 4 }),
  card("shield_center_2", "Mittel-Bollwerk", "🎯", "Schutz", "bonus", "single_square", "Ab Zug 5", "Eigene Figur auf Linien c–f ist 2 Züge lang geschützt.", { type: "shield", minMove: 5, files: [2, 3, 4, 5], duration: 4 }),
  card("shield_flank_2", "Außenbastion", "🧱", "Schutz", "bonus", "single_square", "Ab Zug 5", "Eigene Figur auf Flankenlinien a/b/g/h ist 2 Züge lang geschützt.", { type: "shield", minMove: 5, files: [0, 1, 6, 7], duration: 4 }),

  // =========================================================================
  // KONTROLLE +11
  // =========================================================================
  card("freeze_minor", "Eiskristall", "💠", "Kontrolle", "bonus", "single_square", "Ab Zug 3", "Friert einen gegnerischen Springer oder Läufer für 1 Zug ein.", { type: "freeze", minMove: 3, pieces: ["n", "b"], duration: 2 }),
  card("freeze_heavy", "Kälteschock", "🥶", "Kontrolle", "bonus", "single_square", "Ab Zug 6", "Friert einen gegnerischen Turm oder die Dame für 1 Zug ein.", { type: "freeze", minMove: 6, pieces: ["r", "q"], duration: 2 }),
  card("freeze_center_sq", "Frostkern", "❄", "Kontrolle", "bonus", "single_square", "Ab Zug 4", "Friert eine gegnerische Figur auf Linien c–f für 1 Zug ein.", { type: "freeze", minMove: 4, files: [2, 3, 4, 5], duration: 2 }),
  card("freeze_pawn_long", "Tiefkühlbauer", "🧊", "Kontrolle", "bonus", "single_square", "Ab Zug 6", "Friert einen gegnerischen Bauern für 2 Züge ein.", { type: "freeze", minMove: 6, pieces: ["p"], duration: 4 }),
  card("freeze_knight_long", "Hufeisen-Eis", "⛓", "Kontrolle", "bonus", "single_square", "Ab Zug 7", "Friert einen gegnerischen Springer für 2 Züge ein.", { type: "freeze", minMove: 7, pieces: ["n"], duration: 4 }),
  card("freeze_bishop_long", "Schattenbann", "🔒", "Kontrolle", "bonus", "single_square", "Ab Zug 7", "Friert einen gegnerischen Läufer für 2 Züge ein.", { type: "freeze", minMove: 7, pieces: ["b"], duration: 4 }),
  card("freeze_rook_long", "Turm-Gletscher", "🏔", "Kontrolle", "bonus", "single_square", "Ab Zug 8", "Friert einen gegnerischen Turm für 2 Züge ein.", { type: "freeze", minMove: 8, pieces: ["r"], duration: 4 }),
  card("freeze_mid_band", "Winterfront", "🌨", "Kontrolle", "bonus", "single_square", "Ab Zug 5", "Friert eine gegnerische Figur auf Reihe 4 oder 5 für 1 Zug ein.", { type: "freeze", minMove: 5, rows: [3, 4], duration: 2 }),
  card("freeze_blizzard_2", "Schneesturm", "🌬", "Kontrolle", "bonus", "none", "Ab Zug 10", "Friert bis zu 2 gegnerische Bauern für 2 Züge ein.", { type: "freeze", multi: "two_pawns", minMove: 10, duration: 4 }),
  card("freeze_center_2", "Polarzone", "🧭", "Kontrolle", "bonus", "none", "Ab Zug 9", "Friert gegnerische Figuren im Zentrum (c3–f6) für 1 Zug ein.", { type: "freeze", multi: "center", minMove: 9, duration: 2 }),
  card("freeze_back_2", "Mauerfrost", "🛑", "Kontrolle", "bonus", "single_square", "Ab Zug 8", "Friert eine gegnerische Figur auf ihrer Grundreihe für 2 Züge ein.", { type: "freeze", minMove: 8, enemyBackRank: true, duration: 4 }),

  // =========================================================================
  // BARRIERE +11
  // =========================================================================
  card("wall_a_file", "Sperre A/H", "🚧", "Barriere", "bonus", "single_square", "Ab Zug 2", "Setzt eine Barriere auf ein freies Feld der Linien a oder h (Reihe 3–6).", { type: "wall", minMove: 2, rows: [2, 3, 4, 5], files: [0, 7], duration: 2 }),
  card("wall_b_file", "Sperre B/G", "🪵", "Barriere", "bonus", "single_square", "Ab Zug 2", "Setzt eine Barriere auf ein freies Feld der Linien b oder g (Reihe 3–6).", { type: "wall", minMove: 2, rows: [2, 3, 4, 5], files: [1, 6], duration: 2 }),
  card("wall_c_file", "Sperre C/F", "🧱", "Barriere", "bonus", "single_square", "Ab Zug 3", "Setzt eine Barriere auf ein freies Feld der Linien c oder f (Reihe 3–6).", { type: "wall", minMove: 3, rows: [2, 3, 4, 5], files: [2, 5], duration: 2 }),
  card("wall_d_file", "Sperre D/E", "⛔", "Barriere", "bonus", "single_square", "Ab Zug 3", "Setzt eine Barriere auf ein freies Feld der Linien d oder e (Reihe 3–6).", { type: "wall", minMove: 3, rows: [2, 3, 4, 5], files: [3, 4], duration: 2 }),
  card("wall_rank_3", "Vorposten-Wall", "🏗", "Barriere", "bonus", "single_square", "Ab Zug 2", "Blockiert ein leeres Feld in Reihe 3 für 1 Zug.", { type: "wall", minMove: 2, rows: [5], duration: 2 }),
  card("wall_rank_6", "Gegenposten-Wall", "🚪", "Barriere", "bonus", "single_square", "Ab Zug 2", "Blockiert ein leeres Feld in Reihe 6 für 1 Zug.", { type: "wall", minMove: 2, rows: [2], duration: 2 }),
  card("wall_center_long", "Zentrums-Sperrwerk", "🔩", "Barriere", "bonus", "single_square", "Ab Zug 7", "Sperrt d4, e4, d5 oder e5 für 2 gegnerische Züge.", { type: "wall", minMove: 7, rows: [3, 4], files: [3, 4], duration: 4 }),
  card("wall_flank_long", "Seitenfestung", "🛡", "Barriere", "bonus", "single_square", "Ab Zug 7", "Sperrt ein Flankenfeld (a/b/g/h, Reihe 3–6) für 2 Züge.", { type: "wall", minMove: 7, rows: [2, 3, 4, 5], files: [0, 1, 6, 7], duration: 4 }),
  card("wall_twin_long", "Doppel-Bollwerk", "🏛", "Barriere", "bonus", "none", "Ab Zug 9", "Setzt automatisch 2 Barrieren nahe der Mitte für 2 Züge.", { type: "wall", multi: "twin_center", minMove: 9, duration: 4 }),
  card("wall_bunker_long", "Königs-Kasematte", "🪨", "Barriere", "bonus", "none", "Ab Zug 8", "Setzt eine Barriere direkt vor deinen König für 2 Züge.", { type: "wall", multi: "king_front", minMove: 8, duration: 4 }),
  card("wall_wide", "Feldbarrikade", "🕳", "Barriere", "bonus", "single_square", "Ab Zug 5", "Blockiert ein beliebiges freies Feld auf Reihe 2–7 für 2 Züge.", { type: "wall", minMove: 5, rows: [1, 2, 3, 4, 5, 6], duration: 4 }),

  // =========================================================================
  // MOBILITÄT +11
  // =========================================================================
  card("boost_pawn_knight", "Bauern-Rösselsprung", "♞", "Mobilität", "bonus", "single_square", "Nicht im Schach", "Ein eigener Bauer darf diesen Zug wie ein Springer ziehen.", { type: "boost", boostType: "knight", pieces: ["p"], noCheck: true }),
  card("boost_bishop_knight", "Läufer-Rösselsprung", "🐴", "Mobilität", "bonus", "single_square", "Ab Zug 2, nicht im Schach", "Ein eigener Läufer darf diesen Zug wie ein Springer ziehen.", { type: "boost", boostType: "knight", pieces: ["b"], minMove: 2, noCheck: true }),
  card("boost_rook_knight", "Turm-Rösselsprung", "🦄", "Mobilität", "bonus", "single_square", "Ab Zug 3, nicht im Schach", "Ein eigener Turm darf diesen Zug wie ein Springer ziehen.", { type: "boost", boostType: "knight", pieces: ["r"], minMove: 3, noCheck: true }),
  card("boost_pawn_camel", "Wüstenbauer", "🐪", "Mobilität", "bonus", "single_square", "Ab Zug 4, nicht im Schach", "Ein eigener Bauer zieht diesen Zug zusätzlich im 3×1-Kamelsprung.", { type: "boost", boostType: "camel", pieces: ["p"], minMove: 4, noCheck: true }),
  card("boost_bishop_camel", "Karawanen-Läufer", "🏜", "Mobilität", "bonus", "single_square", "Ab Zug 4, nicht im Schach", "Ein eigener Läufer zieht diesen Zug zusätzlich im 3×1-Kamelsprung.", { type: "boost", boostType: "camel", pieces: ["b"], minMove: 4, noCheck: true }),
  card("boost_rook_camel", "Turm-Kamel", "🐫", "Mobilität", "bonus", "single_square", "Ab Zug 5, nicht im Schach", "Ein eigener Turm zieht diesen Zug zusätzlich im 3×1-Kamelsprung.", { type: "boost", boostType: "camel", pieces: ["r"], minMove: 5, noCheck: true }),
  card("boost_knight_jump2", "Sturm-Springer", "☄", "Mobilität", "bonus", "single_square", "Ab Zug 3, nicht im Schach", "Ein eigener Springer darf 2 Felder diagonal springen.", { type: "boost", boostType: "diag_jump2", pieces: ["n"], minMove: 3, noCheck: true }),
  card("boost_pawn_jump2", "Weitsprung-Bauer", "🦘", "Mobilität", "bonus", "single_square", "Ab Zug 3, nicht im Schach", "Ein eigener Bauer darf 2 Felder diagonal springen.", { type: "boost", boostType: "diag_jump2", pieces: ["p"], minMove: 3, noCheck: true }),
  card("boost_king_diag1", "Königs-Flinkheit", "👣", "Mobilität", "bonus", "single_square", "Ab Zug 8, nicht im Schach", "Dein König darf 2 Felder geradeaus/seitlich ziehen (frei).", { type: "boost", boostType: "king_march", pieces: ["k"], minMove: 8, noCheck: true }),
  card("boost_queen_camel", "Damen-Kamel", "🦅", "Mobilität", "bonus", "single_square", "Ab Zug 6, nicht im Schach", "Deine Dame zieht diesen Zug zusätzlich im 3×1-Kamelsprung.", { type: "boost", boostType: "camel", pieces: ["q"], minMove: 6, noCheck: true }),
  card("boost_pawn_diag_free", "Späher-Schritt", "👁", "Mobilität", "bonus", "single_square", "Ab Zug 1, nicht im Schach", "Ein eigener Bauer darf 1 Feld diagonal vorwärts ziehen (frei).", { type: "boost", boostType: "ghost_pawn", pieces: ["p"], minMove: 1, noCheck: true }),

  // =========================================================================
  // POSITION +11
  // =========================================================================
  card("pos_sprint_2", "Eilbote", "🏃", "Position", "move", "single_square", "Freie Strecke bis vor die letzte Reihe", "Ein eigener Bauer sprintet sofort 2 Felder vorwärts.", { type: "pawn_sprint" }),
  card("pos_swap_late", "Großtausch", "🔀", "Position", "move", "two_own_pieces", "Ab Zug 7, nicht im Schach", "Tausche 2 beliebige eigene Figuren (kein König).", { type: "swap", minMove: 7, noCheck: true }),
  card("pos_knight_home_2", "Heimritt", "🏇", "Position", "move", "single_square", "Eigener Springer unterwegs", "Ein eigener Springer kehrt auf sein Startfeld zurück.", { type: "piece_home", pieceType: "n" }),
  card("pos_rook_home_2", "Turm-Anker", "⚓", "Position", "move", "single_square", "Eigener Turm unterwegs", "Ein eigener Turm kehrt auf eine freie Ecke zurück.", { type: "piece_home", pieceType: "r" }),
  card("pos_bishop_home_2", "Sakristei", "🔔", "Position", "move", "single_square", "Eigener Läufer unterwegs", "Ein eigener Läufer kehrt auf sein Startfeld zurück.", { type: "piece_home", pieceType: "b" }),
  card("pos_queen_home_2", "Thron-Rückkehr", "👑", "Position", "move", "single_square", "Eigene Dame unterwegs", "Deine Dame kehrt nach d1/d8 zurück (oder daneben).", { type: "piece_home", pieceType: "q" }),
  card("pos_evac_2", "Fluchtweg", "🚪", "Position", "move", "none", "Im Schach", "Zieht deinen König sofort auf ein sicheres Nachbarfeld.", { type: "king_evac" }),
  card("pos_retreat_own", "Ausweichmanöver", "↩", "Position", "move", "single_square", "Ab Zug 2, nicht im Schach", "Bewegt eine eigene Figur 1 Feld rückwärts (falls frei).", { type: "nudge", target: "own", dr: 1, dc: 0, minMove: 2, noCheck: true }),
  card("pos_shift_own", "Seitwärts-Ruck", "↪", "Position", "move", "single_square", "Ab Zug 2, nicht im Schach", "Bewegt eine eigene Figur 1 Feld seitlich (falls frei).", { type: "nudge", target: "own", dr: 0, dc: 1, minMove: 2, noCheck: true }),
  card("pos_push_enemy_2", "Gegenwind", "🤛", "Position", "move", "single_square", "Ab Zug 3, nicht im Schach", "Schiebt einen gegnerischen Bauern 1 Feld zurück (falls frei).", { type: "nudge", target: "enemy", pieces: ["p"], dr: -1, dc: 0, minMove: 3, noCheck: true }),
  card("pos_pawn_swap_2", "Reihenwechsel", "🔗", "Position", "move", "two_own_pieces", "Ab Zug 4, nicht im Schach", "Tausche 2 eigene Bauern auf dem Brett miteinander.", { type: "swap", minMove: 4, noCheck: true, onlyTypes: ["p"] }),

  // =========================================================================
  // UPGRADE +11
  // =========================================================================
  card("upg_knight_early", "Schildknappe", "⬆", "Upgrade", "move", "single_square", "Bauer auf Reihe 6 oder 7", "Wandelt einen eigenen Bauern direkt in einen Springer um.", { type: "promote_in_place", toType: "n", rankOffset: [1, 2] }),
  card("upg_bishop_early", "Novize", "🕊", "Upgrade", "move", "single_square", "Bauer auf Reihe 6 oder 7", "Wandelt einen eigenen Bauern direkt in einen Läufer um.", { type: "promote_in_place", toType: "b", rankOffset: [1, 2] }),
  card("upg_rook_early", "Baumeister", "🧱", "Upgrade", "move", "single_square", "Bauer auf Reihe 7", "Wandelt einen eigenen Bauern auf Reihe 7 in einen Turm um.", { type: "promote_in_place", toType: "r", rankOffset: [1] }),
  card("upg_n2b_2", "Kleriker-Tausch", "🔁", "Upgrade", "move", "single_square", "Ab Zug 6, eigener Springer", "Wandelt einen eigenen Springer in einen Läufer um.", { type: "convert", fromType: "n", toType: "b", minMove: 6 }),
  card("upg_b2n_2", "Reiter-Tausch", "🔄", "Upgrade", "move", "single_square", "Ab Zug 6, eigener Läufer", "Wandelt einen eigenen Läufer in einen Springer um.", { type: "convert", fromType: "b", toType: "n", minMove: 6 }),
  card("upg_split_2", "Turm-Zerlegung", "🪓", "Upgrade", "move", "single_square", "Ab Zug 8, eigener Turm", "Turm wird zu Läufer + 1 neuer Bauer entsteht daneben.", { type: "rook_split", minMove: 8 }),
  card("upg_sac_2", "Kartentausch-Opfer", "⚖", "Upgrade", "bonus", "none", "Ab Zug 8, eigene Dame", "Dame wird zu Turm + zieht sofort 2 neue Karten.", { type: "sacrifice_draw", minMove: 8, drawCount: 2 }),
  card("upg_demote_2", "Herabstufung", "⬇", "Upgrade", "move", "single_square", "Ab Zug 12, Rückstand ≥ 2", "Gegnerischer Springer/Läufer wird zu einem Bauern.", { type: "demote_enemy", minMove: 12, minDeficit: 200 }),
  card("upg_recall_minor", "Verstärkung", "↺", "Upgrade", "move", "single_square", "Material-Rückstand", "Holt einen verlorenen Läufer/Springer/Bauern zurück.", { type: "recall", types: ["b", "n", "p"], behindOnly: true }),
  card("upg_pawn_spawn_2", "Nachschub", "👥", "Upgrade", "move", "single_square", "Ab Zug 9, ≤ 6 Bauern", "Erschafft einen neuen Bauern auf deiner 2. Reihe.", { type: "spawn_pawn", minMove: 9, maxOwnPawns: 6 }),
  card("upg_knight_recall_2", "Ersatz-Ritter", "🐎", "Upgrade", "move", "single_square", "Ab Zug 8, Springer verloren", "Holt einen verlorenen Springer auf die Grundreihe zurück.", { type: "recall", types: ["n"], minMove: 8 }),

  // =========================================================================
  // TEMPO +11
  // =========================================================================
  card("tempo_mid", "Mittelspiel-Schub", "⏩", "Tempo", "bonus", "none", "Ab Zug 10, nicht im Schach", "Nach deinem nächsten ruhigen Zug bleibst du dran.", { type: "tempo", minMove: 10, noCheck: true }),
  card("tempo_pawn_mid", "Bauern-Welle", "🌊", "Tempo", "bonus", "none", "Ab Zug 6, nicht im Schach", "Nach deinem nächsten ruhigen Bauernzug bleibst du dran.", { type: "tempo", minMove: 6, filterPiece: "p", noCheck: true }),
  card("tempo_knight_late", "Galopp-Takt", "⚡", "Tempo", "bonus", "none", "Ab Zug 8, nicht im Schach", "Nach deinem nächsten ruhigen Springerzug bleibst du dran.", { type: "tempo", minMove: 8, filterPiece: "n", noCheck: true }),
  card("tempo_bishop_late", "Diagonal-Fluss", "🌠", "Tempo", "bonus", "none", "Ab Zug 8, nicht im Schach", "Nach deinem nächsten ruhigen Läuferzug bleibst du dran.", { type: "tempo", minMove: 8, filterPiece: "b", noCheck: true }),
  card("tempo_rook_late", "Linien-Tempo", "🔥", "Tempo", "bonus", "none", "Ab Zug 9, nicht im Schach", "Nach deinem nächsten ruhigen Turmzug bleibst du dran.", { type: "tempo", minMove: 9, filterPiece: "r", noCheck: true }),
  card("tempo_draw_early", "Frühzug", "🃏", "Tempo", "bonus", "none", "Ab Zug 2", "Zieht sofort 1 zufällige Bonuskarte auf deine Hand.", { type: "draw", count: 1, minMove: 2 }),
  card("tempo_draw_2", "Hand-Refresh", "🎴", "Tempo", "bonus", "none", "Ab Zug 10", "Zieht sofort 2 zufällige Bonuskarten auf deine Hand.", { type: "draw", count: 2, minMove: 10 }),
  card("tempo_refresh_2", "Wiedergeburt", "♻", "Tempo", "bonus", "none", "Mind. 1 benutzte Karte", "Reaktiviert eine deiner bereits benutzten Karten.", { type: "refresh_one" }),
  card("tempo_sabotage_2", "Diebstahl", "💣", "Tempo", "bonus", "none", "Ab Zug 7", "Entfernt zufällig 1 unbenutzte Karte des Gegners.", { type: "sabotage", minMove: 7 }),
  card("tempo_lock_2", "Stille", "🔐", "Tempo", "bonus", "none", "Ab Zug 6", "Gegner darf im nächsten Zug keine Karte einsetzen.", { type: "card_lock", minMove: 6, duration: 2 }),
  card("tempo_clock_60", "Großer Zeitbonus", "⏱", "Tempo", "bonus", "none", "Ab Zug 5", "Gibt dir sofort +60 Sekunden auf der Schachuhr (falls aktiv).", { type: "clock_bonus", minMove: 5, seconds: 60 }),
]);
