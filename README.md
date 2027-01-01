# Chess 2

Moderne, abhängigkeitsfreie **Schach-PWA** (HTML, CSS & Vanilla ES-Module — ohne Backend, ohne Node.js, ohne Build-Step). Spielbar **offline**, **lokal zu zweit**, gegen eine **Web-Worker-KI** oder direkt **Peer-to-Peer via WebRTC**.

## Features

- **Vollständige FIDE-Schach-Engine:** Rochade, En Passant (inkl. horizontaler Fesselung), Bauernumwandlung, Schach/Schachmatt/Patt, 50-Züge-Regel, dreifache Stellungswiederholung, ungenügendes Material, SAN-Notation, FEN Export/Import und Undo.
- **214 Spezialkarten:**
  - **191 reguläre Karten** in 8 Kategorien (*Chaos, Schutz, Kontrolle, Barriere, Mobilität, Position, Upgrade, Tempo*), inkl. **🤠 Wilder Westen** (alle Springer kehren auf ihre Startposition oder das nächste freie Feld zurück).
  - **13 epische Regenbogen-`Crazy`-Karten** im optionalen **🌈 Crazy-Modus** (je 1 pro Spieler).
  - **10 Secret-Karten** mit 1 % Chance bei zufälliger, verdeckter Kartenwahl.
  - Kartenanzahl nach Schwierigkeitsgrad: **Einfach (5)**, **Normal (4)**, **Schwer (3)**, **Klassik (0)**.
  - **Zufällig** oder **Selbst auswählen** im durchsuch- und filterbaren Deck-Picker.
- **🏆 Gewinnkarten-Modus:** 12 alternative Siegbedingungen (z. B. *König des Hügels*, *Königsmörder*, *Dreifach-Schach*, *Turm-Belagerung*) — wahlweise **unterschiedlich** (je 3 eigene Ziele) oder **gleich** (Wettrennen um dieselben 3 Ziele).
- **👁 Gegner-Karten sichtbar (optional):** Zeigt die gegnerischen Normal-, Crazy- und Gewinnkarten inkl. Live-Fortschritt an.
- **Lokale Web-Worker-KI:** Alpha-Beta-Suche mit **Quiescence Search**, **Iterative Deepening**, **Transposition Table** und **aktivierbarer Karten-KI** in 3 Stufen (*Leicht*, *Mittel*, *Schwer*).
- **Serverloser Online-Multiplayer (WebRTC P2P):** Direkte Browser-zu-Browser-Verbindung über `RTCDataChannel` per kopierbarem Code oder `#join=<CODE>`-Link — inkl. Remis, Aufgabe und Revanche.
- **Offline-PWA:** Service Worker (`sw.js`), Web App Manifest, eigene SVG/PNG-Icons, 3 Brett-Themes (*Slate*, *Emerald*, *Walnut*), Web-Audio-Sounds und `localStorage`-Speicherung.

## Karten und Zugfolge

- **Bonus · du ziehst noch** lässt dich nach der Karte eine Figur bewegen. **Beendet deinen Zug** übergibt sofort an die andere Seite.
- Pro Zug ist eine Karte erlaubt. Karten-Overdrive und Jackpot erlauben eine weitere Karte. Nach einem passenden ruhigen Zug (kein Schlag, kein Schach) gibt Doppelzug oder eine vergleichbare Tempokarte einen Extrazug mit neuem Kartenlimit. Den Zeitaufschlag gibt es einmal beim Spielerwechsel.
- Matt und Patt haben Vorrang. Gibt es keinen legalen Figurenzug mehr, endet die Partie, auch wenn eine Karte die Stellung noch ändern könnte.
- Eingefrorene Figuren dürfen nicht selbst ziehen, sprinten, tauschen oder rochieren. Globale Bretteffekte können sie weiterhin versetzen. Bauernsprint und Eilbote dürfen nicht auf der Umwandlungsreihe enden.
- Bei der Stellungswiederholung zählen auch Kartenhände und aktive Effekte mit ihrer Restdauer. FEN beschreibt weiterhin nur die klassische Stellung.
- Neue Spielstände speichern auch Kartenaktionen, Ziele und Zufallsergebnisse. Ältere Spielstände ohne Kartenprotokoll können verlorene Kartenaktionen nicht nachträglich rekonstruieren. Für Online-Partien sollten beide Seiten dieselbe Version verwenden.

## Lokal starten

> **Hinweis:** PWA-Features und ES-Module funktionieren aus Sicherheitsgründen nicht über `file://`, sondern über `http://localhost` oder `https://`.

**Per Doppelklick (Windows):**
```text
Start-Chess2.bat
```

**Oder manuell per PowerShell:**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1 -Port 8080
```
Danach im Browser **`http://localhost:8080/`** öffnen.

## GitHub Pages Deployment

Das Projekt nutzt ausschließlich relative Pfade und benötigt keinen Build-Step:
1. Repository auf GitHub pushen.
2. **Settings → Pages → Build and deployment → Deploy from a branch** wählen (`main` / `/ (root)`).
3. Die PWA (inkl. Offline-Cache und WebRTC-P2P) ist direkt unter `https://<username>.github.io/<repo>/` verfügbar.

*(Hinweis zu P2P: In normalen WLAN-/Mobilfunknetzen reichen die integrierten STUN-Server. Nur hinter sehr strengen Firewalls kann bei Bedarf ein TURN-Relay in `src/p2p.js` ergänzt werden.)*

## Tests

Öffne **`http://localhost:8080/tests/engine.test.html`** im Browser.  
Die Suite prüft u. a. Perft (Startposition bis Tiefe 3, Kiwipete bis Tiefe 2), Sonderregeln, P2P-Signaling-Codec, den Katalog mit **214 Karten**, Karten-Replay und Sonderzüge, **Wilder Westen**, **Crazy-Modus**, **Gewinnkarten**, **Quiescence Search**, **Karten-KI** und den **Web Worker**.

## Projektstruktur

```text
├── index.html                  # App-Shell & Modals
├── styles.css                  # Responsives Dark-Design, Regenbogen- & Gold-Styles
├── manifest.webmanifest        # PWA-Manifest
├── sw.js                       # Service Worker (Offline-Cache)
├── serve.ps1                   # Lokaler PowerShell-Server
├── Start-Chess2.bat            # Ein-Klick-Starter für Windows
├── icons/                      # SVG- & PNG-Icons (192, 512, maskable)
├── scripts/generate-icons.ps1  # Icon-Generator (.NET System.Drawing)
├── src/
│   ├── app.js                  # UI-Controller, P2P-, Karten- & Gewinnkarten-Steuerung
│   ├── audio.js                # Prozedurale Web-Audio-Sounds
│   ├── p2p.js                  # WebRTC DataChannel & Signaling-Codec
│   ├── storage.js              # localStorage-Persistenz
│   ├── engine/
│   │   ├── constants.js        # Konstanten & Koordinaten
│   │   ├── hooks.js            # Erweiterbare ToolRegistry
│   │   ├── state.js            # Spielzustand, FEN & Snapshots
│   │   ├── replay.js           # Karten- und Zugprotokoll für gespeicherte Partien
│   │   ├── rules.js            # FIDE-Regeln, Barrieren & Perft
│   │   ├── cards-catalog.js    # Basis-Kartenkatalog (100 Karten)
│   │   ├── cards-catalog-extra.js # 91 reguläre, 13 Crazy- und 10 Secret-Karten
│   │   ├── cards.js            # Karten-Engine & Hooks (214 Karten)
│   │   ├── victory-cards.js    # 12 alternative Gewinnkarten
│   │   ├── ai.js               # Alpha-Beta, Quiescence, ID, TT & Karten-KI
│   │   └── ai-worker.js        # ES-Modul Web Worker
│   └── ui/
│       ├── board.js            # Interaktives Brett (Klick, Drag-&-Drop, Overlays)
│       └── pieces.js           # Inline-SVG-Staunton-Figuren
└── tests/
    ├── engine.test.html        # Browser-Test-Runner
    └── engine.test.js          # Automatisierte Tests
```
