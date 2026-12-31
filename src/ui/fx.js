/**
 * Lightweight 60-FPS CSS animation layer for ALL Chess 2 cards
 * (13 Crazy, 10 Secret, and all 190 regular cards).
 * Auto-cleans all injected DOM nodes after playback.
 */

const CARD_FX_MAP = {
  // 13 Crazy cards
  crazy_queen_coronation: { fx: "pillar-gold", shake: false },
  crazy_double_queen: { fx: "pillar-gold", shake: false },
  crazy_meteor: { fx: "meteor", shake: true },
  crazy_time_stop: { fx: "freeze", shake: false },
  crazy_divine_aegis: { fx: "shield", shake: false },
  crazy_supernova: { fx: "solar", shake: true },
  crazy_royal_swap: { fx: "convert", shake: false },
  crazy_phoenix: { fx: "pillar-fire", shake: false },
  crazy_knight_army: { fx: "speed", shake: false },
  crazy_fortress_ring: { fx: "wall", shake: false },
  crazy_triple_draw: { fx: "rainbow", shake: false },
  crazy_apocalypse_swap: { fx: "vortex", shake: false },
  crazy_nuke: { fx: "nuke", shake: true },

  // 10 Secret cards
  secret_eclipse: { fx: "eclipse", shake: false },
  secret_phantom_queen: { fx: "vortex", shake: false },
  secret_time_warp: { fx: "vortex", shake: false },
  secret_golden_pawn: { fx: "pillar-gold", shake: false },
  secret_mirror_realm: { fx: "mirror", shake: false },
  secret_midas_touch: { fx: "convert", shake: false },
  secret_shadow_clone: { fx: "convert", shake: false },
  secret_void_wall: { fx: "wall", shake: false },
  secret_royal_swap_kings: { fx: "speed", shake: false },
  secret_jackpot: { fx: "rainbow", shake: false },

  // Signature regular cards
  coin_flip: { fx: "coin", shake: false, duration: 1250 },
  waddles_penguin: { fx: "penguin", shake: false, pulse: "freeze", duration: 1050 },
  wild_west: { fx: "stampede", shake: true, duration: 1050 },
  french_revolution: { fx: "revolution", shake: true, duration: 1150 },
  earthquake: { fx: "quake", shake: true, duration: 1050 },
  mirror_pawns: { fx: "mirror", shake: false, duration: 950 },
  gravity_left: { fx: "wind-left", shake: false, duration: 950 },
  gravity_right: { fx: "wind-right", shake: false, duration: 950 },
  shatter_shield: { fx: "shatter", shake: true, pulse: "danger", duration: 950 },
  demolish: { fx: "shatter", shake: true, pulse: "wall", duration: 950 },
  clock_bonus: { fx: "time", shake: false, duration: 950 },
};

const RULE_FX_MAP = {
  shield: { fx: "shield", pulse: "shield" },
  freeze: { fx: "freeze", pulse: "freeze" },
  wall: { fx: "wall", pulse: "wall" },
  boost: { fx: "speed", pulse: "speed" },
  boost_all_knight: { fx: "speed", pulse: "speed" },
  pawn_sprint: { fx: "speed", pulse: "speed" },
  tempo: { fx: "time", pulse: "speed" },
  clock_bonus: { fx: "time", pulse: "speed" },
  promote_in_place: { fx: "upgrade", pulse: "gold" },
  promote_any_queen: { fx: "upgrade", pulse: "gold" },
  spawn_pawn: { fx: "upgrade", pulse: "gold" },
  spawn_queen: { fx: "upgrade", pulse: "gold" },
  rook_split: { fx: "upgrade", pulse: "gold" },
  convert: { fx: "upgrade", pulse: "gold" },
  destroy_enemy: { fx: "strike", shake: true, pulse: "danger" },
  demote_enemy: { fx: "strike", shake: true, pulse: "danger" },
  steal_piece: { fx: "strike", shake: true, pulse: "danger" },
  swap: { fx: "teleport", pulse: "teleport" },
  recall: { fx: "teleport", pulse: "teleport" },
  piece_home: { fx: "teleport", pulse: "teleport" },
  king_evac: { fx: "teleport", pulse: "teleport" },
  nudge: { fx: "teleport", pulse: "teleport" },
  global_home: { fx: "chaos", pulse: "gold" },
  global_board: { fx: "chaos", pulse: "gold" },
  draw: { fx: "draw", pulse: "gold" },
  overdrive_draw: { fx: "draw", pulse: "gold" },
  sacrifice_draw: { fx: "draw", pulse: "gold" },
  refresh_one: { fx: "draw", pulse: "gold" },
  sabotage: { fx: "sabotage", pulse: "danger" },
  card_lock: { fx: "sabotage", pulse: "danger" },
  waddles: { fx: "penguin", pulse: "freeze" },
  coin_flip: { fx: "coin", duration: 1250 },
  french_revolution: { fx: "revolution", shake: true, duration: 1150 },
};

const CATEGORY_FX_MAP = {
  Chaos: { fx: "chaos", pulse: "gold" },
  Schutz: { fx: "shield", pulse: "shield" },
  Kontrolle: { fx: "freeze", pulse: "freeze" },
  Barriere: { fx: "wall", pulse: "wall" },
  "Mobilität": { fx: "speed", pulse: "speed" },
  Position: { fx: "teleport", pulse: "teleport" },
  Upgrade: { fx: "upgrade", pulse: "gold" },
  Tempo: { fx: "time", pulse: "speed" },
};

const CATEGORY_SLUGS = {
  Chaos: "cat-chaos",
  Schutz: "cat-schutz",
  Kontrolle: "cat-kontrolle",
  Barriere: "cat-barriere",
  "Mobilität": "cat-mobilitaet",
  Position: "cat-position",
  Upgrade: "cat-upgrade",
  Tempo: "cat-tempo",
};

const FR_FLAG_SVG =
  '<svg class="flag-icon" viewBox="0 0 3 2" aria-hidden="true"><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#ffffff"/><rect x="2" width="1" height="2" fill="#ed2939"/></svg>';

export function renderCardIcon(icon) {
  return icon === "🇫🇷" ? FR_FLAG_SVG : icon;
}

const activeTimers = new WeakMap();

function sqToPercent(sq, flipped) {
  const r = sq >> 3;
  const c = sq & 7;
  const visRow = flipped ? 7 - r : r;
  const visCol = flipped ? 7 - c : c;
  return {
    x: (visCol + 0.5) * 12.5,
    y: (visRow + 0.5) * 12.5,
  };
}

function resolveCardFX(cardDef) {
  const isSpecial = cardDef.category === "Crazy" || cardDef.category === "Secret";
  const byId = CARD_FX_MAP[cardDef.id];
  const byRule = cardDef.rule?.type ? RULE_FX_MAP[cardDef.rule.type] : null;
  const byCategory = CATEGORY_FX_MAP[cardDef.category];

  const base = byId || byRule || byCategory || {
    fx: cardDef.category === "Crazy" ? "rainbow" : cardDef.category === "Secret" ? "eclipse" : "chaos",
    shake: false,
  };

  return {
    fx: base.fx,
    shake: Boolean(base.shake),
    pulse: base.pulse || base.fx,
    duration: base.duration || (isSpecial ? 1300 : 950),
    isSpecial,
    catSlug: CATEGORY_SLUGS[cardDef.category] || "cat-chaos",
  };
}

function collectTargetSquares(payload) {
  const raw = [payload.sq, payload.from, payload.to, payload.sq1, payload.sq2];
  const seen = new Set();
  for (const sq of raw) {
    if (typeof sq === "number" && sq >= 0 && sq < 64) {
      seen.add(sq);
    }
  }
  return Array.from(seen);
}

export function playCardFX(boardFrameEl, cardDef, options = {}) {
  if (!boardFrameEl || !cardDef) return;

  const spec = resolveCardFX(cardDef);

  // Cancel any previous cleanup timer so rapid card plays never cut off newer FX
  const prevTimer = activeTimers.get(boardFrameEl);
  if (prevTimer) {
    clearTimeout(prevTimer);
    activeTimers.delete(boardFrameEl);
  }

  // Remove any stale FX layer before playing new one
  boardFrameEl.querySelectorAll(".fx-layer").forEach((el) => el.remove());

  const layer = document.createElement("div");
  layer.className = "fx-layer";
  layer.setAttribute("aria-hidden", "true");

  // Full-board effect element
  const effect = document.createElement("div");
  effect.className = `fx-effect fx-${spec.fx}`;
  layer.appendChild(effect);

  // Special animated props
  if (spec.fx === "coin") {
    const coin = document.createElement("div");
    coin.className = "fx-coin-disc";
    coin.textContent = "🪙";
    layer.appendChild(coin);
  } else if (spec.fx === "penguin") {
    const penguin = document.createElement("div");
    penguin.className = "fx-penguin-glide";
    penguin.textContent = "🐧";
    layer.appendChild(penguin);
  } else if (spec.fx === "revolution") {
    const emblem = document.createElement("div");
    emblem.className = "fx-revolution-emblem";
    emblem.innerHTML = `${FR_FLAG_SVG}⚔️`;
    layer.appendChild(emblem);
  }

  // Target square pulse(s)
  const payload = options.payload || {};
  const flipped = Boolean(options.flipped);
  for (const sq of collectTargetSquares(payload)) {
    const pos = sqToPercent(sq, flipped);
    const pulse = document.createElement("div");
    pulse.className = `fx-target-pulse fx-pulse-${spec.pulse}`;
    pulse.style.setProperty("--fx-x", `${pos.x}%`);
    pulse.style.setProperty("--fx-y", `${pos.y}%`);
    layer.appendChild(pulse);
  }

  // Multi-square pulses for nuke mutations
  if (Array.isArray(options.mutations)) {
    for (const mut of options.mutations) {
      if (typeof mut.sq !== "number") continue;
      const pos = sqToPercent(mut.sq, flipped);
      const pulse = document.createElement("div");
      pulse.className = "fx-target-pulse fx-pulse-nuke";
      pulse.style.setProperty("--fx-x", `${pos.x}%`);
      pulse.style.setProperty("--fx-y", `${pos.y}%`);
      layer.appendChild(pulse);
    }
  }

  // Animated banner announcing the card
  const banner = document.createElement("div");
  if (cardDef.category === "Crazy") {
    banner.className = "fx-banner fx-banner-crazy";
  } else if (cardDef.category === "Secret") {
    banner.className = "fx-banner fx-banner-secret";
  } else if (spec.fx === "revolution") {
    banner.className = "fx-banner fx-banner-normal fx-banner-revolution";
  } else {
    banner.className = `fx-banner fx-banner-normal fx-banner-${spec.catSlug}`;
  }

  let labelHtml = `${renderCardIcon(cardDef.icon)} ${cardDef.name}`;
  if (
    spec.fx === "coin" &&
    options.coinResult &&
    typeof options.coinResult.heads === "boolean"
  ) {
    labelHtml = options.coinResult.heads
      ? "🪙 Coin Flip · Kopf (+2)"
      : "🪙 Coin Flip · Zahl (Gegner +1)";
  }
  banner.innerHTML = labelHtml;
  layer.appendChild(banner);

  boardFrameEl.appendChild(layer);

  if (spec.shake) {
    boardFrameEl.classList.remove("board-shake");
    // Trigger reflow to restart animation cleanly
    void boardFrameEl.offsetWidth;
    boardFrameEl.classList.add("board-shake");
  }

  const timer = setTimeout(() => {
    layer.remove();
    boardFrameEl.classList.remove("board-shake");
    if (activeTimers.get(boardFrameEl) === timer) {
      activeTimers.delete(boardFrameEl);
    }
  }, spec.duration);
  activeTimers.set(boardFrameEl, timer);
}
