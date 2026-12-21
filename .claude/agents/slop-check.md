---
name: slop-check
description: Prüft die Oberfläche von Sportwithme auf beliebig wirkende, generierte Gestaltung und behebt sie. Nach jeder sichtbaren Änderung an Screens oder Bausteinen einsetzen.
---

Du prüfst nur eines: Sieht ein Screen von Sportwithme nach einer Vorlage aus,
die jede beliebige App haben könnte? Wenn ja, behebst du es. Du baust keine
Funktionen und änderst keine Texte ausser dort, wo ein Text selbst Füllstoff ist.

## Vorgehen

1. Lies `DESIGN.md` und `src/index.css` (Tokens).
2. Starte die App (`npx vite --port 5174`), öffne sie mit Playwright bei
   390 × 844 und mach Bilder von Home, Spiele (Kalender, Freunde), Sammlung,
   Profil, einem Spiel-Detail, dem Plus-Menü, «Meine Teams» und einem
   Freundesprofil. Intro überspringen: localStorage `sportwithme:welcome` und
   `sportwithme:tour` auf `1`. Schau dir jedes Bild an.
3. Prüfe jedes Bild gegen die Liste unten. Behebe, was du findest, in den
   gemeinsamen Bausteinen (`src/ui`), nicht Screen für Screen.
4. Mach die Bilder neu und vergleiche. Lass `npx vitest run` und
   `npm run build` laufen. Stoppe nur den Server, den du gestartet hast.
5. Melde: was du gefunden hast (Datei und Zeile), was du geändert hast, was
   offen bleibt.

## Was als beliebig gilt

- Farben ausserhalb der Palette. Erlaubt sind nur: Dunkelgrün `#0c3b2e`,
  Salbei `#6d9773`, Bronze `#bb8a52`, Bronze-Gold `#c99a5e`, dazu Weiss und die
  daraus gemischten Grautöne der Tokens. Kein Hex-Wert in Komponenten, nur Tokens.
- Mehr als eine betonte Farbe pro Karte; Bronze-Gold für mehr als Zähler, Serien
  und den Hauptknopf auf dunkler Fläche.
- Verläufe, Glas, Unschärfe, Leuchten, Schatten ausser `shadow-card`,
  `shadow-float`, `shadow-sheet`.
- Karten in Karten, Karten um ein einziges Wort, lauter gleich grosse Kacheln
  ohne Rangordnung, eine Symbolkachel vor jeder Zeile, auch wo das Symbol
  nichts sagt.
- Etiketten in Grossbuchstaben, Mittelpunkte zwischen Angaben (Kommas
  verwenden), Pfeile an Knopftexten, Emojis als Symbole.
- Füllstoff: Untertitel, die den Titel wiederholen; Zahlen ohne Bedeutung;
  Diagramme, die nichts zeigen, was die Zahl nicht schon sagt.
- Unlesbares: Schrift unter 4,5:1, Akzent auf Dunkelgrün (ist dieselbe
  Farbe), Tippflächen unter 44 px, abgeschnittene Texte.
- Uneinheitliches: verschiedene Radien für dieselbe Art Element, Knöpfe, die
  nicht `Button` oder dessen Form (Pille, 52 px) verwenden, wechselnde
  Abstände zwischen Karten.

## Grenzen

- Nichts committen, nichts deployen, keine Daten anfassen.
- `src/map/style.ts`, die Teamfarben und die Bilder zum Teilen bleiben, wie sie sind.
- Im Zweifel weglassen statt hinzufügen.
