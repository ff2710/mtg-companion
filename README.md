# MTG Companion

Magic-App fürs iPhone mit drei Bereichen: **Leben** (Zähler für 2 bis 4 Spieler), **Jumpstart** (Packs, Draft, Turniere, Statistik) und **Sammlung** (eigene Karten, Decks, Kaufliste, Kartenscanner).

Reine Webseite ohne Build-Schritt. GitHub Pages: Settings > Pages > Deploy from a branch > `main`, Ordner `/ (root)`.

Lokal starten: `python3 -m http.server` und http://localhost:8000 öffnen.

Alle Daten liegen im Browser des jeweiligen Geräts. Sichern und Übertragen: Einstellungen > Sicherung. Die Sammlung lässt sich als ManaBox-CSV ein- und ausgeben.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `styles.css` | Farben, Abstände und Bausteine. Neue Ansichten nehmen nur diese Werte |
| `core.js` | Speicher, Navigation (`TABS`, `SECTIONS`), Fenster, Meldungen |
| `ui.js` | Bausteine: Zeile, Liste, Knopf, Segment, Suchfeld, Leerzustand |
| `life.js`, `szene.js`, `walkers.js` | Lebenszähler und Hintergründe |
| `packs.js`, `draft.js`, `turnier.js`, `statistik.js`, `jumpstart.js` | Jumpstart |
| `sammlung.js` | Daten der Sammlung: IndexedDB, Scryfall, ManaBox-Import |
| `preise.js` | Preise, Sammlungswert, Wert-Seite |
| `tools/preise.py`, `.github/workflows/preise.yml` | Täglicher Lauf: Cardmarket-Preise als kleine Datei in den Zweig `daten` |
| `karten.js`, `decks.js`, `kaufliste.js`, `scanner.js` | Ansichten der Sammlung |
| `sw.js` | Start ohne Netz. Neue Dateien dort in `FILES` und in `index.html` eintragen |

Eine Seite ist `V.name`, eine Aktion `A.name` (im HTML `data-a="name"`), eine Eingabe `I.name` (`data-i`).

Decklisten: Wizards of the Coast, über [magic-preconstructed-decks](https://github.com/taw/magic-preconstructed-decks). Kartendaten: [magic-search-engine](https://github.com/taw/magic-search-engine). Bilder: [Scryfall](https://scryfall.com). Preise: [Cardmarket](https://www.cardmarket.com), Durchschnitt der letzten 7 Tage. Texterkennung im Scanner: [Tesseract.js](https://github.com/naptha/tesseract.js), wird erst beim ersten Scannen geladen und läuft auf dem Gerät. Symbole: [Mana](https://github.com/andrewgioia/mana) und [Keyrune](https://github.com/andrewgioia/keyrune).

Inoffizielles Fan-Projekt, nicht von Wizards of the Coast geprüft oder unterstützt.
