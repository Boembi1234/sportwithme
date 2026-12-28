# Sportwithme – Designsystem

Stand: freigegeben, nach dem Bau des Karten-Screens nachgeführt (siehe
Abschnitt 12). Referenzbreite 390 px, mobile-first, nur heller Modus.

## 1. Leitidee

Groundhopping heisst sammeln. Zwei Dinge aus dieser Welt tragen das Design:

- **Der Spielplan.** Spiele stehen überall als Spielplan-Zeile: Anspielzeit
  links in Tabellenziffern, Heim über Gast, Halle und Liga darunter. Keine
  Karten, keine Kacheln.
- **Der Stempel.** Wer eincheckt, stempelt das Spiel ab. Der Stempel ist das
  einzige Schmuckelement der App und der einzige Ort, an dem die Akzentfarbe
  gross auftritt. Alles andere bleibt ruhig.

Seit dem Design-Audit gilt dazu der Leitsatz: **Das Resultat ist der
Hauptdarsteller, der Stempel gehört dem Fan.** Wer spielt, sieht sein
Resultat gross, aus eigener Sicht («3:2») und auf der Teamfarbe. Sieg und
Niederlage sind Marken, keine Flächen. Der Stempel bleibt dem Zuschauen
vorbehalten.

Aus den Referenzen übernommen: Zeilen ohne Container und rechtsbündige
Kennzahl (Beer With Me 03, Strava 09), Karte mit Sheet und Zähler im
Sheet-Kopf (Strava 02, 06), Kennzahlen als «Label klein, Wert fett»
(Strava 03), Datumsstreifen (Playtomic 05).

Bewusst nicht übernommen: Versal-Labels für Sektionen, Mittelpunkte zwischen
Metadaten, Akzentfarbe als Outline auf aktiven Chips, Foto-Karten im Feed,
dunkles Kartenthema.

## 2. Farben

Neutrale Basis ohne Farbstich, genau eine Akzentfarbe.

| Token | Hex | Einsatz |
|---|---|---|
| `paper` | `#FFFFFF` | Hintergrund aller Screens und Sheets |
| `surface` | `#F3F4F5` | Chips, Avatare, Eingabefelder, gedrückte Zeile |
| `line` | `#E6E7E9` | Haarlinien (1 px), Rahmen inaktiver Chips |
| `ink` | `#000000` | Primärtext, Icons, aktive Chips, aktiver Tab |
| `ink-2` | `#62666D` | Sekundärtext (Kontrast 5,7:1 auf Weiss) |
| `ink-3` | `#A3A7AD` | Deaktiviert, Platzhalter, nicht gesammelte Einträge – nie für Lesetext |
| `accent` | `#E4002B` | Stempelrot (Kontrast 4,8:1 mit weisser Schrift) |
| `accent-pressed` | `#BC0023` | Gedrückter Zustand der Akzentfläche; rote Schrift auf `accent-tint` (5,8:1) |
| `accent-tint` | `#FDEBEE` | Fläche hinter Erspieltem (Punktezeile, neuer Bonus) |

Feed-Töne (nur als Schleier und Rollen-Marke auf Feed-Karten, sonst nirgends):
`win` `#0E9F4F` gespielt und gewonnen, `loss` `#3A3D42` gespielt und verloren
(dunkelgrau: Rot steht nur für Aktionen),
`draw` `#62666D` unentschieden, `fan` `#D4246F` zugeschaut. So sieht man
ohne Text, wer gespielt und wer zugeschaut hat.

Karte (nur im Kartenstil, sonst nirgends): Land `#F5F5F3`, Wasser `#DCE3E8`,
Grünflächen `#EBEEE8`, Strassen `#FFFFFF`, Beschriftung `#8A8E94`.

**Wofür der Akzent steht.** Stempelrot bedeutet «deins»: die eine
Hauptaktion pro Screen, der gewählte Pin, alles Gesammelte und Erspielte
(Stempel, Punkte, freigeschaltete Kantone) und der Live-Punkt. Auswahl und
Navigation sind schwarz, nicht rot. Fehler und Hinweise stehen in `ink` mit
Icon – es gibt kein Fehler-Rot und kein Erfolgs-Grün.

Regel: höchstens eine rot gefüllte Fläche pro Bildschirmausschnitt, Stempel
ausgenommen.

## 3. Schrift

Eine Familie: **Archivo** (variabel, Achsen Stärke und Breite, selbst
gehostet). Die Breitenachse ersetzt eine zweite Schrift: Titel und Zahlen
laufen leicht schmal (88 %), Fliesstext normal (100 %). Das hat einen
Zweck – «Grasshopper Club Zürich» und «Kloten-Dietlikon Jets» passen so bei
390 px in eine Zeile.

| Rolle | Grösse / Zeile | Stärke | Breite | Einsatz |
|---|---|---|---|---|
| `numeral` | 40 / 40 | 700 | 88 | Punktestand, Punktesumme nach Check-in |
| `display` | 28 / 32 | 700 | 88 | Screen-Titel (Profil, Feed), Teams im Spiel-Detail |
| `title` | 20 / 24 | 700 | 88 | Sheet-Titel, Abschnittstitel, Tagesüberschrift über der Karte |
| `body-strong` | 16 / 22 | 600 | 100 | Teamnamen in Zeilen, Buttons, Namen |
| `body` | 16 / 22 | 400 | 100 | Fliesstext |
| `meta` | 14 / 18 | 400 | 100 | Zweite Zeile: Halle, Liga, Zeitstempel (`ink-2`) |
| `caption` | 12 / 16 | 500 | 100 | Tab-Beschriftung, Wochentag, Bonus-Marke |

Feste Grössen: 12, 14, 16, 20, 28, 40. Keine Zwischenwerte.

- Zahlen immer als Tabellenziffern (`tabular-nums`): Zeiten, Punkte, Ränge.
- Gross-/Kleinschreibung normal. Keine Versalien, keine Sperrung.
- Metadaten werden durch Zeile, Spalte oder Komma getrennt, nicht durch
  Mittelpunkte.
- Schweizer Rechtschreibung (ss statt ß), Zeit als `18:00`, Datum als
  `Sa, 19. Dez.`

## 4. Abstände

4-px-Raster. Erlaubte Schritte: **4, 8, 12, 16, 24, 32, 48**.

| Mass | Wert |
|---|---|
| Seitenrand | 16 |
| Abstand Icon/Avatar zu Text | 12 |
| Zeile einzeilig | min. 56 hoch |
| Spielplan-Zeile | 88 hoch (12 oben/unten, drei Textzeilen) |
| Zwischen Abschnitten | 32 |
| Abschnittstitel zu Inhalt | 12 |
| Tippfläche | min. 44 × 44, auch wenn das Icon 24 ist |
| Tab-Leiste | 56 + sichere Zone unten |

Linksbündig, immer. Zentriert sind nur der Stempel und Inhalte in runden
Elementen.

## 5. Ecken

Radius folgt der Rolle, nicht einer Einheitsgrösse.

| Radius | Wert | Einsatz |
|---|---|---|
| keine | 0 | Zeilen, Abschnitte, Kartenfläche, Tab-Leiste |
| `sm` | 6 | Bonus-Marken, Liga-Kürzel |
| `md` | 12 | Buttons, Eingabefelder, Punkte-Aufschlüsselung |
| `lg` | 24 | Nur obere Ecken von Bottom Sheets |
| `full` | 999 | Chips, Avatare, Pins, Datumswahl, Schalter |

## 6. Tiefe

Trennung entsteht durch Weissraum und Haarlinien. Schatten gibt es genau
zwei, und nur für Dinge, die wirklich schweben:

- `float` – `0 1px 3px rgba(0,0,0,.16)`: Pins, Chips und Bedienelemente
  **über der Karte**.
- `sheet` – `0 -2px 16px rgba(0,0,0,.10)`: Bottom Sheets.

Kein Schatten auf Zeilen, Buttons, Avataren, Tab-Leiste. Keine Verläufe,
keine Unschärfe, keine Transparenz-Flächen.

## 7. Icons

Eine Bibliothek: **Phosphor Icons**, Gewicht `regular`, 24 px (20 px in
Chips und Meta-Zeilen). Aktiver Tab: gleiches Icon in `fill`. Farbe `ink`
oder `ink-2`, rot nur im Rahmen der Akzentregel.

Sportarten: Unihockey `hockey`, Fussball `soccer-ball`, Handball
`person-simple-throw`, Volleyball `volleyball`.

Keine Emojis, keine zweite Icon-Quelle.

## 8. Bewegung

| Was | Dauer | Kurve |
|---|---|---|
| Sheet öffnen/schliessen | 280 ms | `cubic-bezier(.2,.8,.2,1)` |
| Pin wählen (Grösse, Farbe) | 150 ms | ease-out |
| Chip, Button gedrückt | 100 ms | ease-out |
| Stempel nach Check-in | 420 ms, einmalig | Aufsetzen mit leichtem Überschwingen, danach zählen die Punkte hoch |

Tab-Wechsel ohne Animation. Keine Einblend-Effekte beim Scrollen. Bei
`prefers-reduced-motion` nur Überblenden, der Stempel erscheint direkt.

## 9. Komponenten

**Tab-Leiste.** Vier Tabs mit Icon und Beschriftung (`caption`), weiss,
Haarlinie oben. Aktiv: `ink`, Icon gefüllt. Inaktiv: `ink-2`.

**Spielplan-Zeile.** Das zentrale Muster, überall gleich aufgebaut:

```
 18:00   Grasshopper Club Zürich            (A)(L) +2
 [ico]   Zug United
         Sporthalle Hardau, NLA
```

Zeitspalte 48 breit (`body-strong`, Tabellenziffern, Sport-Icon darunter),
Teams in `body-strong`, dritte Zeile `meta`. Rechts Avatar-Stapel der
Freunde. Randlos, Haarlinie ab Textkante. Ganze Zeile ist Tippfläche.

**Pin.** Ein Pin pro Halle und Tag. Weisser Kreis 40 px, Sport-Icon in
`ink`, Schatten `float`, Tippfläche 48. Mehrere Spiele in der Halle: Zahl
statt Icon. Freunde dabei: bis zu zwei Avatare 24 px rechts unten neben dem
Kreis, damit das Icon frei bleibt. Gewählt: rot gefüllt, weisses Icon, 48 px.

Würden sich Pins beim aktuellen Zoom überdecken (unter 44 px Abstand),
werden sie zu einem Pin mit der Summe der Spiele zusammengefasst. Antippen
zoomt hinein, bis die Hallen einzeln stehen. Die gewählte Halle wird nie
zusammengefasst.

**Bottom Sheet.** Weiss, Radius `lg` oben, Griff 36 × 4 in `line`. Über der
Karte drei Zustände: Peek 76 px (Zähler «13 Spiele», darunter «in 12 Hallen,
5 mit Freunden»), Liste (78 % der Kartenhöhe) und Halle (so hoch wie ihr
Inhalt, höchstens 72 %). Gezogen wird am Kopf, der Inhalt scrollt selbst.
Das Spiel-Detail öffnet sich als volles Sheet; nur dann wird der Hintergrund
abgedunkelt (`rgba(0,0,0,.32)`).

**Volles Sheet.** Beginnt 24 px unter dem oberen Rand, Radius `lg` oben,
Griff und Schliessen-Knopf (44 × 44) rechts oben. Der Inhalt scrollt, die
Aktionen stehen fest am unteren Rand über einer Haarlinie. Schliessen über
Knopf, Antippen des Hintergrunds, Escape oder «Zurück» des Browsers.

**Datumsstreifen.** 14 Tage, horizontal scrollbar. Zelle 52 × 64 (bei 390 px
ist der achte Tag angeschnitten und zeigt, dass es weitergeht): Wochentag
(`caption`, `ink-2`), Tag (`body-strong`). Gewählt: schwarzer Kreis 36 px,
weisse Zahl. Tage mit Freunden bekommen einen Punkt 4 px in `ink` darunter.

**Filter-Chip.** Höhe 36 (Tippfläche 44), Radius `full`, `meta` in 500.
Inaktiv: weiss; über der Karte mit Schatten `float`, sonst mit Rahmen
`line`. Aktiv: `ink` gefüllt, weisse Schrift. Mehrfachauswahl möglich.

**Buttons.** Höhe 52, Radius `md`, `body-strong`, volle Breite.
Primär: rot gefüllt, weiss – einmal pro Screen («Einchecken»).
Sekundär: `surface` gefüllt, `ink` («Ich gehe hin»); gewählt: `ink`
gefüllt mit Häkchen. Still: nur Text in `ink`. Deaktiviert: `surface`,
Text `ink-3`; der Grund steht in `meta` direkt beim Schalter darüber
(«Einchecken geht nur in der Halle.»). Beschriftung sagt, was passiert; der
Zustand danach heisst gleich («Einchecken» → «Eingecheckt»). Zwei Buttons
nebeneinander teilen die Breite hälftig.

**Avatar.** Kreis, Initialen in `caption` 600 auf `surface`. Grössen 24, 36,
64. Stapel überlappt um 8 (auf Pins um 4), höchstens drei, danach «+2» als
Text. Wer selbst spielt, ist invertiert (schwarz, weisse Initialen); wer
zuschaut, grau. Ein Ring war bei 24 px auf der Karte nicht zu erkennen.

**Kennzahl.** Label in `meta` (`ink-2`), Wert in `title` darunter. In Reihe
mit gleich breiten Spalten, getrennt durch Weissraum, nicht durch Linien
oder Kacheln.

**Rangliste.** Zeile 56: Rang (Tabellenziffer, 24 breit), Avatar 36, Name,
Punkte rechtsbündig in `body-strong`. Die eigene Zeile liegt auf
`accent-tint`.

**Punkte-Aufschlüsselung.** Liste aus Zeilen «Grund – Punkte rechts»,
Haarlinien dazwischen. Vor dem Check-in heisst der Abschnitt «Mögliche
Punkte» mit der Summe in `title` rechts; danach «Eingecheckt» mit Stempel
und Summe in `numeral` (`accent`). Gibt ein Spiel keine Punkte (eigenes
Spiel, viertes Spiel des Tages), steht statt der Liste ein Satz mit dem
Grund.

**Bonus-Marke.** Höhe 24, Radius `sm`, `caption`, `accent-tint` mit Schrift in
`accent-pressed`: «Neue Halle +15». Rot nur für eigene Boni; was Freunde
gesammelt haben, steht auf `surface` in `ink`.

**Stempel.** Kreis 96 px, 2 px Kontur und Schrift in `accent`, keine
Füllung, um −8° gedreht: Hallenname im oberen Bogen, Ort im unteren, Datum
in der Mitte. Die Bogenschrift ist Zeichnung, nicht Lesetext; Halle und
Datum stehen immer zusätzlich in normaler Schrift daneben. In der Sammlung
56 px mit dem Datum des ersten Besuchs, Name in `caption` darunter; nicht
besuchte Hallen als gestrichelter Kreis in `ink-3`. Sportarten folgen
demselben Muster mit Icon statt Datum.

**Liga-Marke.** Höhe 32, Radius `sm`, `meta`, Sport-Icon 16 davor.
Gesammelt: `accent-tint` mit `accent-pressed`; offen: `surface` mit `ink-2`.

**Abzeichen.** Zeile 64: Icon 24 im Kreis 44, Titel in `body-strong`,
Bedingung in `meta`. Erreicht: Kreis `accent-tint`, Icon gefüllt, Häkchen
rechts. Offen: Kreis `surface`, Icon `ink-3`, Fortschritt «6 von 10» rechts.

**Feed-Beitrag.** Randlos, Haarlinie über die volle Breite. Kopf: Avatar 36,
Name (bei mir «Du»), Datum in `meta`, Punkte rechts in `title` (eigene in
`accent`). Darunter Heim über Gast mit Resultat rechts, Halle und Liga in
`meta`, ein Satz zum Zusammenhang («Sara spielte. Mit dir und Nina.») und
Bonus-Marken. Der ganze Beitrag öffnet das Spiel.

**Schweizer Karte.** Kantone als Flächen: freigeschaltet `accent`, offen
`surface`, Grenzen 1 px `paper`. Keine Beschriftung in der Karte, Liste der
Kantone darunter.

**Schalter.** 52 × 32, an: `ink`. Für «Standort simulieren».

**Spielbericht im Feed.** Ein Beitrag pro Spiel, auch wenn mehrere aus dem
Freundeskreis berichten. Kopf: Avatar-Stapel der Spielenden (schwarz, weil
sie selbst spielen), Namen («Du und Tim»), «Spielbericht vom So, 13. Dez.»
in `meta`. Im Resultat steht das eigene Team in `body-strong`, der Gegner
in `body`. Ein Bericht zeigt die Werte als Kennzahlen-Reihe; mehrere als
Tabelle mit Spaltenköpfen in `caption` und einer Zeile pro Person (Avatar
24, Vorname, Werte rechtsbündig in `body-strong`). Darunter Notizen in
`body` (bei mehreren mit Namen davor) und «Luca war dabei.» in `meta`.

**Applaus.** Klatsch-Icon 24 mit Zahl in `meta` 600, Tippfläche 44, gilt dem
ganzen Beitrag. Offen: `ink-2`, ohne Zahl steht «Applaus». Von mir gegeben:
Icon gefüllt in `accent`, Zahl in `accent-pressed`.

**Zähler.** Minus und Plus als runde Flächen 44 auf `surface`, Wert
dazwischen in `title` mit Tabellenziffern, 48 breit. Für Resultat und
persönliche Werte im Spielbericht. Am Anschlag ist das Zeichen `ink-3`.

**Hinweis im Feed.** Steht ein eigener Spielbericht aus, liegt zuoberst ein
randloser Block mit Haarlinie darunter: «Dein Spiel ist vorbei», Spiel in
`meta`, Button sekundär «Spielbericht schreiben». Kein Rot, damit der Feed
ruhig bleibt; rot ist erst «Spielbericht teilen» im Sheet.

**Abschnittstitel.** `title`, linksbündig, 32 Abstand nach oben. In der
Sammlung eine Ebene darunter: `body-strong` links, Stand «6 von 31» in
`meta` rechts. In langen Listen bleibt die Tagesüberschrift beim Scrollen
oben stehen.

## 10. Text in der Oberfläche

- Du-Form, kurze Sätze, normale Schreibweise.
- Aktionen heissen durchgehend gleich: «Ich gehe hin», «Einchecken».
- Leere Zustände sagen, was zu tun ist: «An diesem Tag spielt niemand, den
  du kennst. Filter zurücksetzen».
- Sperren nennen den Grund: «Einchecken geht nur in der Halle.»

## 11. Nicht erlaubt

Farbverläufe, Glaseffekte, Leuchten, Emojis als Icons, Karte-in-Karte,
Kachelraster, Schatten ausserhalb von Abschnitt 6, zentrierte Titel,
Werbesprache, Platzhaltertext, eine zweite Akzentfarbe.

## 12. Änderungen seit dem Entwurf

Beim Bau des Karten-Screens angepasst, jeweils mit Grund:

- Spielplan-Zeile 88 statt 76 hoch: drei Textzeilen brauchen 62 px plus
  Innenabstand.
- «Spielt selbst» als invertierter Avatar statt als Ring (Lesbarkeit bei
  24 px).
- Avatare am Pin 24 statt 20 px und neben statt auf dem Kreis.
- Zusammengefasste Pins für Hallen, die sich überdecken würden (neu).
- Datumszelle 52 × 64 statt 48 × 60 (Scroll-Hinweis, Punkt unter dem Kreis).
- Tagesüberschrift über der Karte in `title` statt `display`, damit die
  Karte mehr Höhe bekommt.
- Beschriftungen in der Karte stehen in Noto Sans, weil die Kacheln nur
  diese Schrift liefern.

Beim Bau der übrigen Screens angepasst:

- Der Grund für den gesperrten Check-in steht beim Schalter «Standort
  simulieren» statt unter dem Button; so bleibt die Aktionszeile ruhig.
- Kein Zeitfenster für den Check-in, weil sich die Demo sonst nur am
  Spieltag zeigen liesse.
- Bonus-Marken von Freunden sind neutral, damit Rot «deins» bleibt.
- Abschnittstitel in der Sammlung zeigen den Stand («6 von 31») statt eines
  Links «Alle».
- Neu beschrieben: volles Sheet, Liga-Marke, Abzeichen, Feed-Beitrag.
- Die Karte kehrt nach einem Tag- oder Filterwechsel zum Startausschnitt
  zurück, solange man sie nicht selbst verschoben hat. Wird dort nicht
  gespielt, bleibt der Startausschnitt als Orientierung im Bild.

Mit den Spielberichten dazugekommen:

- Spielbericht im Feed, Applaus, Zähler und Hinweis im Feed (siehe
  Komponenten).
- Der Feed-Filter heisst «Aktivität» statt «Check-ins», weil er nun auch
  Spielberichte zeigt.
- Wer selbst spielt, erscheint mit schwarzem Avatar auch am eigenen Spiel
  auf der Karte und in den Listen.

Feed belebt:

- Spielberichte zeigen das Resultat gross: Teamnamen in `title`, Tore in
  `numeral`, die Zahl des Verlierers in `ink-3`. Darüber eine Marke «Sieg»
  (`ink` gefüllt), «Niederlage» oder «Unentschieden» (`surface`).
- Einzelne Werte stehen in `display` statt `title`.
- Auszeichnungen «Hattrick» und «Saisonbestwert» als neutrale Marke mit
  Medaillen-Icon 16.
- Check-ins zeigen rechts den Stempel der Halle in 72 px: rot bei mir,
  schwarz bei Freunden.
- Neben dem Applaus stehen bis zu drei Avatare 24 derer, die applaudiert
  haben.

## Änderungen: Teilen und Einladen

- **Teilen-Knopf**: Icon `Export` (Phosphor), 44 px, ohne Fläche. Im Spiel-Detail oben rechts neben dem Schliessen-Knopf, im Feed unter jedem Spielbericht rechts neben dem Applaus. Kein Akzent, das Icon ist Tinte oder Tinte-2.
- **Teilen-Sheet**: zwei Abschnitte, «Als Bild» und «Freunde einladen». Formatwahl mit zwei Chips (Hochkant, Quadrat), Vorschau auf Fläche `surface` mit Schatten `float`. Einziger Primärknopf: «Bild teilen».
- **Grafik** (1080 × 1920 und 1080 × 1080): weisser Grund, linksbündig, Rand 88 px. Wortmarke, Zeile in Stempelrot (vor dem Spiel «Komm an mein Spiel» oder «Wer kommt mit?», danach Sieg, Niederlage oder Schlussresultat), Teams gross in 700, Resultat rechts mit Verlierer in Tinte-3, Linie, Datum, Halle, Liga. Der Stempel der Halle unten rechts ist der einzige Blickfang. Unten der Link als lesbarer Text. Mit eigenem Spielbericht stehen im Hochformat die eigenen Werte unter den Angaben.
- **Einladungsliste**: Zeile mit Avatar, Name und rundem Auswahlfeld rechts (ausgewählt schwarz mit Haken, Auswahl ist schwarz). Bereits Eingeladene zeigen statt des Feldes ihren Status als Meta-Zeile: eingeladen, geht hin, kann nicht.
- **Einladung im Feed**: steht ganz oben, vor dem Hinweis zum Spielbericht. Avatar, «Lena lädt dich ein», Spiel, Datum und Halle, darunter zwei gleich breite Knöpfe «Ich gehe hin» (schwarz) und «Kann nicht» (sekundär).

## Änderungen: Vereine, Teams und Spielplan

- **Mehrstufiges Sheet**: Vereinssuche, Team anlegen, Team-Seite, Einladen, Kalender-Import, Spiel erfassen und Hallenwahl laufen in einem vollen Sheet. Ab der zweiten Stufe steht oben links ein Zurück-Pfeil (44 px), rechts bleibt «Schliessen». Pro Stufe höchstens ein Primärknopf, in der Fusszeile.
- **Eingabefeld**: Beschriftung als Meta-Zeile in Tinte-2 darüber, Feld 52 px hoch, Fläche `surface`, Radius 12, ohne Rahmen. Fokus: 2 px Innenring in Schwarz. Platzhalter in Tinte-3. Gleiches Aussehen für Auswahlzeilen (Halle wählen) mit Pfeil rechts.
- **Listenzeile**: mindestens 56 px, Titel in `body-strong`, darunter Meta, Trennlinie unten, Pfeil rechts in Tinte-3, wenn die Zeile weiterführt.
- **Entweder-oder** (Sportart, Heim oder Auswärts, Halle oder Platz): Chips, der gewählte schwarz.
- **Halle im Kalender-Import**: Jeder Termin bekommt eine Halle, notfalls ohne Standort. Sie steht als Meta-Zeile, darunter «Andere Halle wählen» in Tinte.
- **Kartenwahl**: Karte 240 px hoch, Radius 12, feste Nadel in Stempelrot in der Mitte; man schiebt die Karte, nicht die Nadel.
- **Hinweis nach einer Aktion** («5 Spiele importiert.»): Meta-Text auf Fläche `surface`, Radius 12, direkt unter dem Kopf. Kein Akzent, kein Icon.
- **Meine Teams**: siehe «Teams übersichtlich» weiter unten. Mitspielende haben wie überall den schwarzen Avatar.

## Änderungen: Kalender-Abo

- **Import-Schritt**: oben das Feld «Kalender-Link» mit Sekundärknopf «Kalender abrufen». Datei und eingefügter Text sind die Ausnahme und liegen eingeklappt darunter («Ohne Link: Datei oder Text»).
- **Termin-Zeile**: Gegner in `body-strong`, darunter Datum, Zeit, Heim oder Auswärts, dann die Halle. Eine Halle, die angelegt wird, heisst «Neue Halle: Name, Ort (Kanton)» in Tinte-2, mit Textknopf «Andere Halle wählen» in Tinte. Schon erfasste, unveränderte Termine stehen ganz in Tinte-3; verschobene tragen «verschoben» in der Meta-Zeile.
- **Primärknopf** nennt, was passiert: «12 Spiele übernehmen». Die Rückmeldung danach sagt dasselbe: «12 Spiele importiert, 6 Hallen angelegt.»
- **Team-Seite**: Mit verbundenem Kalender steht unter dem Spielplan, wann er zuletzt abgeglichen wurde, dazu der Sekundärknopf «Jetzt abgleichen» und leise «Kalender-Link ersetzen». Kein schwarzer Knopf, weil der Abgleich von selbst läuft. «Einzelnes Spiel hinzufügen» gibt es nur ohne Kalender. Klappt der Abgleich nicht, steht der Hinweis in `fan-text` an derselben Stelle.
- **Verein fehlt**: Wer in der Suche oder im Verein-Schritt nichts findet, kommt nach der Sportart direkt zur Kalender-Anleitung, der Name ist schon ausgefüllt. Der Knopf «Verein hinzufügen» steht unter dem Suchfeld statt in der Fusszeile, damit ihn die Tastatur nicht verdeckt.
- **Absturz**: statt einer weissen Seite ein Satz und der Primärknopf «Neu laden» (`Crash`).
- **Kalender ersetzen**: nur das Link-Feld, ohne Datei und Text. Gehört der Kalender zu einem anderen Team, steht der Grund unter dem Feld und der Primärknopf bleibt gesperrt.

## Änderungen: Design-Audit

- **Leitsatz** «Das Resultat ist der Hauptdarsteller, der Stempel gehört dem
  Fan» (Abschnitt 1).
- **Feiermoment** nach dem Posten: Grund in Teamfarbe (sonst Schwarz),
  Resultat in `t-score` (64 px), Serie und Höhepunkte zählen hoch. Nach
  Niederlagen ohne Animation. Schrift je nach Teamfarbe schwarz oder weiss
  (Kontrast mindestens 4,5:1).
- **Plus nach Moment:** zuoberst eine schwarze Fläche mit dem, was gerade
  ansteht (Resultat posten oder «Ankündigen»), die drei Wege kleiner
  darunter.
- **Teamfarbe** wird nach dem Beitritt erfragt und trägt Feiermoment und
  Teilen-Bild.
- **Teilen-Bild für eigene Resultate:** Teamfarbe, Resultat sehr gross,
  eigene Werte, Name mit Avatar, Serie klein. Keine Karte.
- **Neue Tokens:** `line-strong` #8C9096 für Ränder inaktiver Chips,
  `win-text` #0A7F3F für Sieg-Grün als Schrift, `ease-pop`, Klassen
  `skeleton` und `pop-in`.
- **Laden und Offline:** Skelett statt weissem Screen, Leiste «Offline,
  Stand HH:MM», Berichte warten in einer Warteschlange.
- **Tabs bleiben:** Home, Spiele, Plus, Sammlung, Profil. Den Vorschlag des
  Audits (F9), «Sammlung» ins Profil zu verschieben und einen Crew-Tab
  einzuführen, haben wir verworfen. Die Sammlung bleibt eigener Tab.

## Änderungen: Spiele eintragen

Ziel: Jede Person postet ihr erstes Spiel ohne Team, Liga oder Kalender.

- **Drei Wege im Plus, immer dieselben:** «Spiel posten» (gespielt),
  «Spiel ankündigen» (kommt noch), «Ich schaue zu». Keiner endet in einem
  Hinweis «Füge zuerst dein Team hinzu».
- **Eine Sprache:** *posten* für Gespieltes («Spiel posten», auf einem
  bekannten Spiel «Resultat posten»), *ankündigen* für Kommendes
  («Ankündigen», danach «Angekündigt»), *hinzufügen* nur für den Spielplan
  eines Teams. Nicht mehr: ansagen, erfassen, eintragen, Bericht.
- **Schnelles Formular:** ein Bildschirm mit Team, Gegner, Resultat und der
  Hauptstatistik. Das Resultat steht in zwei grossen Feldern (`display`,
  64 px hoch) mit den Teamnamen darunter. Datum als Chips «Heute»,
  «Gestern», «Anderes Datum». Alles Weitere liegt hinter «Mehr angeben».
- **Fehlendes benennen:** Ist der Primärknopf gesperrt, steht darunter in
  `meta`, was noch fehlt («Es fehlt noch: der Gegner, das Resultat.»).
- **Ohne Team:** Der eingetippte Name gilt als einzelnes Spiel und wird
  beim nächsten Mal im Textfeld vorgeschlagen, nicht als Chip. Passt er zu einem Team mit Spielplan,
  erscheint es darunter mit «Hier spiele ich».
- **Ort ohne Standort:** Ein frei eingetippter Ort oder «Ort offen» hat
  keine Nadel auf der Karte, steht nicht in der Hallensuche und zählt nicht
  für Hallen und Kantone. «Ort offen» wird im Feed nicht angezeigt.
- **Startschritte:** zuerst «Erstes Spiel posten», dann «Team mit Spielplan
  wählen», dann «Crew einladen».

## Änderungen: Geführter Einstieg

- **Drei Schritte nach der Anmeldung**, ganzer Bildschirm, links
  ausgerichtet: «Wo spielst du?» (Team), «Dein letztes Spiel?» (Resultat),
  «Deine Saison läuft» (Spielerkarte und Crew-Link). Oben ein Fortschritt
  aus drei Strichen und «Überspringen»; jeder Schritt lässt sich auslassen.
- **Team in zwei Angaben:** Name und Sportart. Gibt es das Team schon,
  steht es darunter mit «Hier spiele ich». Liga, Halle und Spielplan werden
  hier nicht gefragt. Wer nur zuschaut, springt direkt zur Crew.
- **Erstes Spiel:** Hat das Team einen Spielplan, stehen die letzten Spiele
  ohne Resultat zur Auswahl. Sonst das schnelle Formular, das Team ist
  schon gesetzt.
- **Der Lohn sofort:** Nach dem Posten die Feier, danach die eigene
  Spielerkarte mit Bilanz pro Team («1 Spiel, 1 Sieg, 1 Tor»).
- **Spielplan als Angebot am Schluss**, keine Bedingung. Der zweite
  Startschritt heisst für Leute mit Team «Spielplan holen».
- **Liga offen:** Ein Team ohne Liga zeigt nur die Sportart. Der Platzhalter
  «Liga offen» erscheint nirgends, und es gibt keine Tabelle.
- **Wer ihn sieht:** neue Konten ohne Resultat und ohne Check-in, einmal pro
  Gerät. Danach folgt die Frage nach dem Profilfoto. Zum Anschauen in der
  Demo: `?einstieg` an die Adresse hängen.

## Änderungen: Nutzen zeigen

- **Beispiel auf der leeren Spielerkarte:** Solange ich kein Spiel gepostet
  habe, zeigt meine Karte ein gestrichelt umrandetes Beispiel «deine Karte
  nach acht Spielen» (Spiele, Siege, Hauptwert, Serie) und darunter, was
  sonst noch entsteht. Im Profil folgt der Knopf «Erstes Spiel posten», im
  Einstieg nicht. Bei Freunden erscheint das Beispiel nie.
- **Was ein Post bewirkt:** Die Feier endet mit zwei Zeilen unter einer
  feinen Linie: der Platz in der Crew-Rangliste («Neu auf Platz 2 von 6 in
  deiner Crew, nach Toren», ein Aufstieg in `body-strong`) und wer es sieht
  («Lena, Jonas und 4 weitere sehen es im Feed»). Ohne Crew steht dort die
  Einladung, sie zu holen. Spiele ausserhalb der Hauptsportart zählen in der
  Rangliste nach Spielen.

## Änderungen: Mein Kalender

- **Zwei Rollen, zwei Farben, überall gleich:** Wo ich spiele, ist Tinte
  (Symbol Trikot, «Du spielst», vorbei «Gespielt»). Wo ich zuschaue, ist die
  Fan-Farbe #D4246F (Symbol Feldstecher, «Du schaust zu», vorbei
  «Zugeschaut»). Spielen geht vor: Spielt mein Team, zählt das Spiel nie als
  Zuschauen.
- **Spiele, «Mein Kalender»** ersetzt «Geplant» und «Meine Spiele». Oben der
  Monat mit Pfeilen, unter jedem Tag ein Punkt pro Rolle, darunter eine
  Legende. Dann die Termine nach Tag, mit einem Farbbalken links. Was im
  laufenden Monat schon vorbei ist, steht am Schluss unter «Schon vorbei im
  Dezember», gedämpft und mit Resultat aus meiner Sicht. Der Filter «Rolle»
  zeigt nur Spielen oder nur Zuschauen.
- **Nächste Einsätze** auf Home (früher «Nächste Spiele deiner Freunde»): die
  nächsten zwei, egal wie weit weg, mit «8 weitere zeigen» bis auf zehn
  aufklappbar. Pro Zeile zuerst wer
  spielt oder zuschaut, dann wann, dann die Paarung. Ohne kommende Spiele
  steht dort eine Zeile, die «Spiele» öffnet.
- **Personen ohne Verbindung** öffnen dasselbe Profil-Sheet, zeigen aber nur
  Name, Teams, gemeinsame Freunde und die Knöpfe (`src/ui/PersonCard.tsx`).
  «Freundschaft anfragen» ist der Hauptknopf, «Folgen» der zweite.
- **Resultate vom Team:** Trägt jemand ein Resultat ein, gilt es fürs ganze
  Team. Freunde der anderen sehen es über den Posts («Nicos Team hat
  gewonnen»), bis jemand davon selbst postet (`src/domain/teamResults.ts`). Der
  Satz nennt das Team, nicht die Person: Wer gespielt hat, wissen wir nicht.
- **Melden** gibt es bei Beiträgen, Kommentaren und Profilen über die drei
  Punkte, immer mit demselben Sheet (`src/ui/ReportMenu.tsx`).
- **Neue Version:** Die App sieht beim Zurückkehren nach und lädt sich selbst
  neu (`src/update.ts`), ohne Hinweis. Ist gerade ein Dialog offen oder etwas
  eingetippt, wartet sie.
- **Home zeigt den Kalender nicht:** Die eigenen Termine stehen nur unter
  Spiele, «Mein Kalender». Heute und offene Resultate bleiben als Hinweis oben.
- **Im Handy-Kalender speichern:** im Kalender für alle kommenden Termine
  und im Spieldetail für ein Spiel. Es entsteht eine .ics-Datei
  («Ich spiele: A gegen B», Halle als Ort, Link zum Spiel). Ein Abo, das
  sich selbst nachführt, ist das noch nicht.
- Das Spieldetail nennt die Rolle zuoberst («Du spielst», «Du schaust zu»).

## Änderungen: Einladungen beantworten

- **Einladungen auf Home** standen hier zuoberst; seit «Ankündigen und
  anfeuern» stehen sie unter den nächsten Einsätzen. Weiterhin auch
  oben in «Spiele» (Kalender und Freunde). Sie zählen nicht zu den zwei
  Hinweisen, die Home sonst zeigt.
- **Eine Karte pro Einladung:** wer einlädt («Lena spielt und lädt dich
  ein»), Datum und Zeit, die Teams in `title`, Halle, Treffpunkt, wer schon
  dabei ist. Darunter immer dieselben drei Antworten: «Ich komme» (Rot,
  ganze Breite), «Vielleicht» und «Kann nicht» (sekundär, halbe Breite).
- **Mehrere Einladungen** liegen nebeneinander zum Wischen. Die Karte ist
  86 % breit, damit die nächste hervorschaut; oben rechts «2 von 3». Jede
  Antwort nimmt die Karte weg, die nächste rückt nach.
- **Rückmeldung mit Rückgängig:** «Zugesagt. Lena sieht es, und es steht in
  deinem Kalender.», «Abgesagt. Lena sieht es.», «Gemerkt. Kurz vor dem
  Spiel fragen wir nochmals.»
- **Vielleicht** ist ein eigener Status (`maybe`). Das Spiel steht im
  Kalender als offener Termin: hohler pinker Punkt, blasser Balken,
  Etikett «Vielleicht», Datumskachel nur umrandet. Zwei Tage vor Anpfiff
  kommt die Einladung zurück in den Stapel. Wer eingeladen hat, sieht
  «vielleicht». In die Datei für den Handy-Kalender kommen nur Zusagen.
- **Im Spieldetail** stehen dieselben drei Antworten unten, solange eine
  Einladung offen oder auf «Vielleicht» ist.
- **Zahl am Home-Tab:** offene Einladungen (dieselben wie im Stapel) als
  roter Kreis oben rechts am Haus, `caption` fett, mit weissem Rand. Der
  Screenreader hört «Home, 2 offene Einladungen».

## Änderungen: Einladungen so einfach wie eine Anfrage

Ersetzt den Stapel zum Wischen und die Übersicht «Deine Einladungen». Vorbild
sind Follower-Anfragen: eine Zeile, eine Liste, zwei Knöpfe.

- **Home:** eine Zeile «Einladungen», links der Avatar der ersten Person,
  die einlädt (sonst ein Papierflieger), darunter «3 neu, 1 gesendet», rechts
  die Zahl der neuen im roten Kreis. Nur sichtbar, solange es etwas gibt.
- **Liste (Sheet)** mit zwei Tabs: «Erhalten» und «Gesendet», je mit Zahl.
  - Erhalten: eine Kachel pro Einladung: Avatar, «Lena lädt dich ein», das
    Spiel, Datum und Zeit, darunter «Zusagen» (Rot) und «Absagen» (grau)
    nebeneinander. Nach der Antwort verschwindet die Kachel; Meldung mit
    Rückgängig.
  - Gesendet: eine Kachel pro Spiel: Spiel, Datum, die Eingeladenen als
    Avatare (pinkes Häkchen: kommt, graues Kreuz und blass: kann nicht, ohne
    Zeichen: noch keine Antwort), darunter «2 von 5 kommen». Antippen öffnet
    das Spiel; dort lädt «Weitere einladen» mehr Leute ein.
- **«Vielleicht» gibt es nicht mehr.** Wer nicht antwortet, bleibt offen.
  Frühere «Vielleicht»-Antworten gelten beim Lesen als offen.
- **Spieldetail:** unten «Zusagen» und «Absagen», solange eine Einladung
  offen ist. Bei einer eigenen Abmachung als Fan steht «Deine Einladung» mit
  denselben Avataren und «2 von 5 kommen».
- **Kalender:** unter Terminen mit eigener Einladung «Eingeladen: 2 von 5
  kommen».
- **Erinnern** (Glocke) steht im Backlog unter der finalen Phase.

## Änderungen: Ein Wort fürs Einladen

Zu einem Spiel heisst es überall **«Einladen»** (Knopf mit UserPlus), egal ob
es das eigene Spiel ist, ob schon jemand eingeladen ist oder ob ein Treffpunkt
dazukommt. Das Blatt heisst «Einladen», darin «Wen einladen?», der Knopf unten
«2 Freunde einladen». «Mit Crew abmachen», «Weitere einladen» und «Neu
abmachen» gibt es nicht mehr. Wer einlädt, «lädt ein» (statt «macht ab»).
«Freunde einladen» ohne Spiel bleibt für das Einladen in die App.

## Änderungen: Unihockey-Icon

Unihockey hat ein eigenes Icon statt der gekreuzten Eishockey-Stöcke von
Phosphor: ein Stock mit gebogener Schaufel (Schaufel als dicker Strich, 30)
und rechts unten der Ball mit drei Löchern. Gezeichnet im Phosphor-Raster
(256er Fläche, Strich 16, runde Enden), damit es neben Fussball und
Volleyball gleich schwer wirkt. Liegt in `src/ui/SportIcon.tsx`.

## Änderungen: Einführung

Sechs kurze Seiten zum Wischen, beim ersten Öffnen und jederzeit über das
Fragezeichen im Kopf von Home (zwischen Crew und Suche).

- **Aufbau jeder Seite:** Bild mittig in der freien Fläche, darunter Titel
  (`display`) und ein, zwei Sätze, nahe am Daumen. Titel stehen auf allen
  Seiten auf derselben Höhe. Unten Punkte als Fortschritt (aktiver Punkt
  lang) und rechts «Weiter», auf der letzten Seite «Los geht’s». Oben rechts
  «Überspringen».
- **1, wofür:** «Deine Freunde spielen überall». Drei Freunde in drei
  Sportarten, beim Resultat nur «? : ?». «Genau dafür gibt es Sportwithme.»
- **2, posten:** «Spielen und posten» mit der Beispielkarte (Sieg,
  Resultat, Kommentar).
- **3, in der Nähe:** «Spiele in deiner Nähe», auch Amateurligen: drei
  Spiele mit Zeit, Liga und Distanz (roter Pin).
- **4, vernetzen:** «Vernetzen und einladen»: eigenes Spiel mit fünf
  Eingeladenen (Häkchen, offen, Kreuz) und «3 von 5 kommen schauen».
- **5, sammeln:** «Sammeln»: Schweizer Karte mit vier Kantonen in Rot,
  darunter vier Badges (drei erreicht, eines mit Fortschrittsring).
- **6, wie starten:** «In drei Schritten startklar»: Team wählen, nach dem
  Spiel posten, Crew einladen. Nummeriert, weil es eine Reihenfolge ist.
- **Ablauf:** Einführung zuerst; ohne Konto folgt «Mach mit» (Mitmachen,
  Anmelden, Umschauen), die Beispielkarte steht dort nicht nochmals. Gesehen
  oder übersprungen merkt sich `sportwithme:tour`. Links auf Freunde oder
  Spiele (andere Pfade als `/`) zeigen sie nicht.

## Änderungen: Freunde statt Crew

- **Wort:** In der Oberfläche heisst es überall «Freunde» statt «Crew»
  («Deine Freunde sehen es», «Rangliste unter Freunden», «Freunde
  einladen»). Im Code heisst der Home-Screen weiter `CrewScreen`.
- **Übersicht «Freunde»** (Home, Symbol oben, und Profil): oben «Freunde
  einladen», darunter offene Anfragen mit «Ablehnen» und «Annehmen», dann
  zwei Tabs «Deine Freunde» mit Zahl und «Rangliste». Jede Zeile: Avatar,
  Name, Punkte, rechts ein grauer Knopf «Entfernen». Antippen der Zeile
  öffnet das Profil.
- **Entfernen** fragt kurz nach («Jonas als Freund entfernen?») und beendet
  die Freundschaft in beide Richtungen; Meldung «Jonas entfernt.». Dasselbe
  im Profil über das Menü («Als Freund entfernen»).
- **Teamkollegen ohne Freundschaft** stehen mit «Aus deinem Team» in der
  Liste, mit «Anfragen» statt «Entfernen»: Sie sind nur über das Team
  verbunden und sehen voneinander Spiele und Resultate. Im Profil steht das
  über der Spielerkarte, mit «Freundschaft anfragen».

## Änderungen: Teams übersichtlich

Ziel: Auf einen Blick sehen, wo ich fest spiele, und ein Team mit einem Tipp
verlassen. Ein Plauschspiel macht die Liste nicht länger.

- **Festes Team oder einzelnes Spiel:** Ein Team ist, wo ich fest spiele; es
  hat einen Spielplan. Ein Plauschspiel, Firmenturnier oder Aushilfseinsatz
  ist ein einzelnes Spiel mit einem frei getippten Namen. Es steht nie in
  «Meine Teams».
- **Spielerkarte:** feste Teams als eigene Zeile, alle einzelnen Spiele
  zusammen in der Zeile «Einzelne Spiele» mit Spielen und Siegen. Die Zeile
  führt nirgends hin und hat keinen Pfeil. In den Saisonwerten gilt
  dasselbe: «Einzelne Spiele, Plauschspiele».
- **Formular «Spiel posten»:** Als Chips stehen nur feste Teams und «Anderes
  Team». Unter dem Namensfeld steht für Leute mit Team: «Zählt als einzelnes
  Spiel. Deine Teamliste bleibt, wie sie ist.»
- **Zeile «Teams» im Profil**, direkt unter «Freunde», gleich gebaut: Icon,
  Titel, darunter die Teamnamen oder «Noch kein Team, hier hinzufügen».
- **Sheet «Meine Teams»**, gleich gebaut wie «Freunde»: zuoberst der
  Primärknopf «Team hinzufügen», darunter je Team eine Zeile mit Wappen,
  Name, Sportart und Liga und dem Stand des Spielplans («Spielplan: 3
  kommende Spiele» oder «Kein Spielplan»). Rechts der graue Knopf
  «Verlassen».
- **Verlassen fragt nach:** «X verlassen? Die Spiele des Teams sind dann
  nicht mehr deine. Was du schon gepostet hast, bleibt in deinem Verlauf.»
  Danach die Rückmeldung mit «Rückgängig». Das Team verschwindet von der
  Karte; gepostete Spiele bleiben im Verlauf und zählen weiter fürs richtige
  Team, weil jeder Bericht sein Team kennt.
- **Eine Teamseite:** Die zweite Teamansicht hinter «Spielplan verwalten»
  gibt es nicht mehr. Reihenfolge auf der Teamseite: Kopf, Bilanz,
  Spielplan, Resultate, Tabelle, Farbe (falls sie fehlt), dann «Mitspieler
  einladen» und «Team verlassen».
- **Block «Spielplan»:** Titel, darunter der Stand in Meta («3 kommende
  Spiele» oder «Noch keine kommenden Spiele. Wer den Spielplan holt, holt
  ihn für das ganze Team.»), die nächsten drei Spiele, dann genau ein
  schwarzer Knopf: «Spielplan holen», mit hinterlegtem Abo «Spielplan
  aktualisieren». Darunter still «Einzelnes Spiel hinzufügen».
- **Nach einer Aktion** (Team angelegt, Spiele importiert, Spiel
  hinzugefügt) schliesst das Sheet und die Teamseite zeigt das Ergebnis; die
  Rückmeldung kommt als Toast.
- **Sheets stapeln sich nach Öffnungszeit:** Das zuletzt geöffnete Sheet
  liegt oben, egal wo es im Baum steht (Ebenen 40 bis 44).

## Änderungen: Kein Team doppelt

Ziel: Wer einen Kalender holt, den schon jemand geholt hat, landet im
bestehenden Team statt in einem zweiten mit leerem Spielplan.

- **Woran die App das Team erkennt:** am selben Kalender-Link, sonst daran,
  dass die meisten Termine schon im Spielplan eines Teams stehen (gleiche
  Kennung im Kalender, sonst gleiche Zeit in derselben Halle). Ein Team zählt
  erst ab drei gemeinsamen Terminen und sechs von zehn; ein Gegner teilt nur
  ein oder zwei Spiele und wird so nie verwechselt.
- **Hinweis:** Fläche `surface`, Radius 12, Titel in `meta-strong`, darunter
  ein Satz in `meta`. Kein Akzent, kein Icon. Beim Anlegen: «Dieses Team
  gibt es schon», mit «4 von 5 Spielen stehen im Spielplan von X. Du trittst
  bei, statt es doppelt anzulegen.» Im eigenen Team: «Diese Spiele gehören
  schon zu X».
- **Der Primärknopf sagt, was passiert:** «Beitreten», mit neuen Spielen
  «Beitreten und Spiele übernehmen», als Mitglied «Zum Team», im eigenen
  Team «Bei X beitreten».
- **Leeres Team räumt sich auf:** Hat das eigene Team noch kein Spiel,
  verschwindet es beim Wechsel aus «Meine Teams». Der Hinweis sagt das
  vorher.

## Änderungen: Farben ausprobieren

Ziel: Farben entscheiden, ohne die App umzubauen.

- **Eine Quelle:** Alle Farben sind Tokens in `src/index.css` (@theme) und
  gleichlautend in `src/design/palette.ts`. Ein Test hält beide gleich. Kein
  Screen nennt eine Farbe direkt; auch die Teilen-Bilder lesen die Tokens.
  Fest bleiben nur die Karte und die Vereinsfarben der Teams.
- **Fünf Hauptfarben:** Akzent, Dunkel, Hintergrund, Fläche, Fan. Die
  Feinheiten (gedrückter Akzent, blasse Schrift, Linien, Niederlage,
  Unentschieden) folgen den Hauptfarben, bis jemand sie selbst setzt.
- **Werkzeug:** Die Adresse mit `?farben` öffnen. Unten erscheint das Feld
  «Farben» mit fertigen Zusammenstellungen, Farbwähler und Hex-Feld je
  Farbe. Jede Änderung gilt sofort für die ganze App und bleibt auf dem
  Gerät. «Einklappen» lässt einen kleinen Knopf stehen, damit die App frei
  ist. Danach steht «Farben ausprobieren» auf diesem Gerät im Profil.
- **Lesbarkeit:** Fällt der Kontrast von Schrift auf Akzent, Hintergrund
  oder Fläche unter 4,5:1, steht eine Warnung im Werkzeug.
- **Entscheid übernehmen:** «Werte kopieren» liefert die abweichenden Farben
  als Text. Die Werte kommen dann in `index.css` und `palette.ts` und gelten
  für alle.
- **Das Werkzeug selbst** trägt feste Farben (weiss, fast schwarz), damit es
  lesbar bleibt, egal was gerade ausprobiert wird.


## Änderungen: Karten und Waldfarben

Auf Wunsch abgelöst: der Look aus Schwarz, Stempelrot und Textzeilen. Die
Abschnitte 1, 2, 5, 6 und 11 gelten nur noch, wo sie dem Folgenden nicht
widersprechen. Aufbau, Tabs, Texte und Schrift bleiben.

**Farben.** Vier Farben, sonst nichts (das Gelb #FFBA00 ist auf Wunsch durch Bronze-Gold ersetzt):

| Token | Hex | Einsatz |
|---|---|---|
| `ink`, `accent` | `#0C3B2E` | Schrift, Hauptknopf, Plus, gewählte Chips, dunkle Karten |
| `win` | `#6D9773` | Sieg, Fortschritt, Ring, gesammelte Regionen |
| `fan` | `#BB8A52` | Zuschauen: Datumskachel, Punkte im Kalender, Stempel |
| `gold` | `#C99A5E` | Bronze-Gold: Zähler, Serie, Hauptknopf auf dunkler Fläche; immer mit dunkler Schrift |

Dazu Weiss (`paper`) für Karten, `ground` `#F3F5F1` als Seitengrund und die
aus Dunkelgrün gemischten Töne (`surface`, `line`, `ink-2`, `ink-3`). Als
Schrift auf Weiss gelten die dunkleren `win-text` und `fan-text`. Fehler
stehen in `fan-text`. Akzent und Schrift sind dieselbe Farbe: Auf einer
dunklen Fläche ist der Hauptknopf deshalb gelb (`Button variant="gold"`).

**Karten.** Seiten liegen auf `ground`, Inhalte auf weissen Karten
(`card`: Radius 20, `shadow-card`), 16 px vom Rand, 12 px Abstand
untereinander. Zeilen, die zusammengehören, teilen sich eine Karte mit
Haarlinien; ein Beitrag oder ein Spiel ist je eine Karte. Keine Karte in
einer Karte. Sheets bleiben weiss.

**Formen.** Knöpfe und Chips sind Pillen. Felder haben Radius 14. Die
Tab-Leiste schwebt als Karte über dem Grund, das Plus sitzt in der Mitte.
Chips haben statt eines Rahmens den Kartenschatten.

**Bilder statt Zahlenreihen.** Der Sieg-Ring (`WinRing`) zeigt Siege von
Spielen einer Saison. Ein Symbol steht in einer getönten Kachel
(`IconTile`), wo die Zeile eine Aktion oder ein Ziel ist, nicht vor jeder
Zeile.

**Nicht erlaubt bleibt:** Verläufe, Glas, Leuchten, weitere Farben, Emojis
als Symbole, Etiketten in Grossbuchstaben, Mittelpunkte zwischen Angaben.

**Prüfung.** `.claude/agents/slop-check.md` beschreibt einen Agenten, der
nach jeder sichtbaren Änderung die Screens auf beliebig wirkende
Gestaltung prüft und sie behebt.

## Änderungen: 3D-Bilder

Szenen und Icons im Knetstil, erzeugt mit Gemini, liegen als WebP in
`public/art` und kommen über `src/ui/Art.tsx` (`Art`, `ArtGlyph`,
`SportArt`). Drei wiederkehrende Figuren (Leo, Ben, Mia) tragen die vier
Farben der App. Die Prompts stehen in `scripts/art-prompts.py`; neue Bilder
immer mit demselben Stil-Text erzeugen.

- **Wo:** Einführung (eine Szene pro Seite), Begrüssung, die drei Schritte
  des Einstiegs, leere Zustände (keine Freunde, kein Stempel, leerer Monat,
  nichts in der Nähe), Plus-Menü, Profilzeilen, Kalender-Export,
  Sportarten in der Sammlung.
- **Nicht:** in der Tab-Leiste, in Zeilen-Metadaten, in kleinen
  Grössen unter 32 px und auf dunklen Flächen. Dort bleiben die
  Strichsymbole.
- Die Bilder haben einen rein weissen Grund und werden mit
  `mix-blend-multiply` gezeigt, damit sie auf Weiss und auf dem Seitengrund
  ohne Kasten sitzen.

## Änderungen: Hallen auf der Karte

- **Import:** Hallen ohne Koordinaten sucht die App bei swisstopo. Nur ein
  eindeutiger Treffer (gleicher Name, gleiche Gemeinde, gleiche Art) kommt von
  selbst auf die Karte, sonst bleibt der Ort Text.
- **Spieldetail:** Fehlt der Standort, steht unter dem Ort die Zeile «Halle auf
  die Karte setzen». Das Sheet fragt «Ist das die Halle?» (klarer Vorschlag)
  oder «Wo ist die Halle?» (Vorschläge zum Antippen). Die Nadel steht fest, die
  Karte schiebt man. Speichern geht erst, wenn die Nadel bewusst sitzt.
- **Karte zum Setzen:** wie die grosse Karte, dazu Strassennamen, Schulen,
  Sportanlagen und dunklere Gebäude.
- **Grosse Karte:** «2 Hallen noch ohne Standort» erklärt fehlende Nadeln. Bei
  erfassten Hallen gibt es «Standort korrigieren».
- **Öffentliche Spielseite:** ohne Standort keine Karte und kein Kanton.
- **Quelle:** «© swisstopo» steht beim Setzen und im Hinweis der Karten.

## Änderungen: Wettkampf posten

- **Grundsatz:** Jeder Beitrag hängt an einem Spiel oder Wettkampf. Keine
  Trainings, keine Vorschläge wie Laufen, Velo oder Fitness, keine Strecken.
- **Plus-Menü:** vierter Weg «Wettkampf posten» mit Medaille, gleich nach «Spiel
  posten». Wer noch nie einen hatte, wählt zuerst die Sportart (tippen oder frei
  eintippen), sonst ist die letzte vorgewählt.
- **Formular:** Wettkampf, Resultat, Wann, dann Foto, Satz und wer auch dabei
  war. Wettkampf und Resultat sind Pflicht. Hat jemand vom selben Anlass schon
  gepostet, steht der Name zum Antippen da und bringt das Datum mit.
- **Feed:** gleich gross wie ein Spiel, Foto 4:3, Resultat in `t-display`,
  darunter der Name des Wettkampfs. Die Zeile «Luca war auch dabei» verbindet
  Beiträge vom selben Anlass.
- **Detail:** «Am selben Wettkampf» zeigt die Resultate der anderen.
- **Überschrift** über dem Feed: «Beiträge» statt «Resultate».
- **Zeichen zur Sportart** (`SportGlyph`): aus dem Wort erkannt, sonst eine
  Medaille. Kein eigenes Bild pro Sportart.
- **Profil:** «Wettkämpfe», Anzahl pro Sportart im Kalenderjahr und die letzten
  Resultate. Nur bei Freunden.
- **Einstieg:** «Ich starte an Wettkämpfen ohne Team» führt direkt zum ersten
  Beitrag.

## Änderungen: Ankündigen und anfeuern

- **Grundsatz:** Home zeigt zuerst, wer als Nächstes antritt, dann was war.
  Reihenfolge: eigener Fanblock oder «Heute spielst du», Live, der nächste
  Einsatz gross (`StartHero`), «Wie lief es?», «Nächste Einsätze»,
  Einladungen, Hinweise, «Beiträge».
- **Einsatz** (`src/domain/starts.ts`) ist ein Spiel oder ein angekündigter
  Wettkampf. Die Zeile sagt, was die Person macht: «Sara spielt», «Luca
  schwingt», «Nina klettert». Unbekannte Sportart: «Nina tritt an».
- **Höchstens eine dunkle Karte:** Steht der eigene Fanblock oben, ist die grosse
  Karte darunter weiss.
- **Anfeuern** gilt mit dem ersten Tipp. Danach öffnet das Sheet: vier Sätze zum
  Antippen oder ein eigener, bis 80 Zeichen, freiwillig. «Doch nicht anfeuern»
  nimmt alles zurück.
- **Fanblock:** alle, die jemanden vor einem Einsatz anfeuern. Auf Home als Karte
  mit einem Satz und Gesichtern, im Sheet und im Detail als Liste.
- **Plus-Menü:** fünfter Weg «Wettkampf ankündigen», mit Tag und freiwilliger
  Startzeit.
- **Wie lief es?** erscheint nach dem angekündigten Tag. «Lief nicht» füllt das
  Resultat mit «Lief nicht nach Plan», änderbar. Beide Antworten sind gleich
  schnell, damit auch schlechte Tage gepostet werden.
- **Maskottchen:** ein Murmeltier mit Stirnband (`Murmel` in `src/ui/Art.tsx`),
  ohne Namen. Fünf Posen: pfeift (Einsatz, Anfeuern), jubelt (Fanblock, Sieg),
  fragt (Resultat), schläft (nichts los), Medaille (Feier, Einführung).
  Höchstens zwei pro Bildschirm, nie als Schmuck neben einem Text, der allein
  genügt. Die Bilder sind freigestellt und dürfen als Einzige der 3D-Bilder auf
  Dunkelgrün stehen, ohne `mix-blend-multiply`.
- **Einführung:** drei Seiten mit dem Murmeltier.

## Änderungen: Mitteilungen

- **Grundsatz:** Eine Mitteilung sagt etwas über eine Person, nie «Schau mal
  wieder rein». Fünf Anlässe: Freunde treten an, Anfeuern und Kommentare, «Wie
  lief es?», Resultate von Freunden, Anfragen und Einladungen. Applaus meldet
  sich nicht.
- **Text:** Wer und was im Titel («Luca schwingt heute um 13:00»), darunter der
  Wettkampf oder der Satz. Keine Emojis, keine Ausrufe von uns. Texte in
  `src/domain/pushText.ts`.
- **Mass halten:** Mehrere Anlässe derselben Art werden eine Mitteilung. Nach
  Anfeuern 30 Minuten Pause, nach Resultaten eine Stunde, von 22 bis 8 Uhr Ruhe.
  Wer selbst mitspielt oder schon anfeuert, bekommt keinen Hinweis zum Einsatz.
- **Fragen:** Karte auf Home («Verpass keinen Einsatz»), erst wenn man Freunde
  hat und die ersten Schritte erledigt sind. Die Frage des Handys kommt erst nach
  dem Tipp auf «Einschalten». «Später» gilt drei Wochen, beim zweiten Mal für immer.
- **Sheet «Mitteilungen»** (`src/ui/PushSheet.tsx`, auch unter Einstellungen):
  einschalten, dann ein Schalter pro Anlass. Auf dem iPhone im Browser stehen dort
  drei Schritte zum Home-Bildschirm, weil Apple es nur dort erlaubt.
- **Antippen** öffnet das Spiel, den Wettkampf (`/wettkampf/…`) oder die Freunde
  (`/freunde`), «Wie lief es?» und Sammelmeldungen öffnen Home.
