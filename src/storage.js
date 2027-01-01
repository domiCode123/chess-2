const GAME_KEY = "chess2.activeGame.v1";
const PREFS_KEY = "chess2.prefs.v1";

export const DEFAULT_PREFS = Object.freeze({
  theme: "slate",
  sound: true,
  coordinates: true,
  autoFlip: false,
  pieceStyle: "classic",
  pieceColorW: "#f8fafc",
  pieceColorB: "#1e293b",
});

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFS, ...prefs }));
  } catch {
    // ignore storage quota or privacy-mode errors
  }
}

export function loadSavedGame() {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.initialFen !== "string" || (!Array.isArray(data.actions) && !Array.isArray(data.uciMoves))) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function saveGame(payload) {
  try {
    localStorage.setItem(GAME_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // ignore
  }
}
