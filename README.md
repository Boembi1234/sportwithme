# Sportwithme

Proof of Concept für eine mobile Web-App (PWA): Groundhopping für alle
Sportarten in der Schweiz. Man checkt an Spielen ein, sammelt Hallen, Ligen,
Sportarten und Kantone und sieht, wo Freunde spielen oder zuschauen.

Gebaut für 390 px Breite, ohne Login und ohne Backend. Alle Daten sind
Beispieldaten.

## Starten

Voraussetzung: Node 22 oder neuer.

```bash
npm install
```

```bash
npm run dev
```

Danach `http://localhost:5173` öffnen, am besten in der mobilen Ansicht des
Browsers bei 390 px Breite.

Weitere Befehle:

| Befehl | Zweck |
| --- | --- |
| `npm run build` | Typprüfung und Produktions-Build nach `dist/` |
| `npm run preview` | Den Build lokal ausliefern |
| `npm test` | Tests für Punkteregeln, Spielberichte, Kalender-Import und Pin-Gruppierung |
| `npm run mock` | Spiele, Check-ins, Zusagen und Spielberichte neu erzeugen |
| `npm run venues` | Sportanlagen des Kantons Zürich aus OpenStreetMap laden |
| `node scripts/generate-canton-shapes.mjs` | Kantonsflächen für die Kantonsbestimmung aus Koordinaten |
| `node scripts/generate-setup.mjs` | `supabase/setup.sql` aus Schema und Stammdaten erzeugen |
| `node scripts/generate-cantons.mjs` | Kantonsumrisse für die Schweizer Karte neu erzeugen |

Netlify baut mit `npm run build` und liefert `dist/` aus (`netlify.toml`).

## Was drin ist

Stand nach der Build-Spec, Phase 1 (`supabase/build-spec.sql` enthält die
Datenbank-Änderungen dazu):

- **Home** (Start, früher «Crew»): höchstens zwei Hinweise oben (Teameinladung,
  «Heute spielst du», «Wie ist es ausgegangen?», offene Abmachung), dann
  «Live» mit «Ich komme schauen» und «Hopp!», «Heute», «Diese Woche» und
  «Resultate» als endloser Feed (20 Beiträge pro Schritt). Auf den Karten
  stehen keine Punkte mehr, dafür die letzten zwei Kommentare und ein
  ⋯-Menü zum Melden und Blockieren.
- **Posten** (das Plus): «Ich spiele heute», «Ich schaue zu», «Resultat
  posten». Das Resultat geht über Zahlenfelder; 0:0 ohne Eingabe fragt
  nach. Danach eine Zusammenfassung mit Saison, Serie, Meilenstein oder
  Saisonbestwert und «Teilen». Den eigenen Bericht kann man löschen.
- **Resultate aus der Crew** zeigen, wer sie erfasst hat, und haben
  «Resultat stimmt nicht?». Zwei gleiche Meldungen korrigieren es.
- **Kommentare** im Spiel-Detail, bis 500 Zeichen, eigene löschbar.
- **Profil** beginnt mit der Spielerkarte, dann Spiele pro Team,
  Spielverlauf, Sammlung (mit «Zugeschaut») und Abzeichen getrennt nach
  Spieler und Fan. Freundesprofile sehen gleich aus, mit «Gemeinsam».
- **Einladen**: Jede Person hat einen kurzen Link `/i/<code>`. Ohne Konto
  öffnet er eine eigene Seite (wer einlädt, nächstes Spiel, wie viele
  Freunde schon dabei sind); nach der Anmeldung seid ihr befreundet.
- **Einstellungen** (Zahnrad im Profil): Name, Foto, Sichtbarkeit,
  Blockierte, Abmelden, Konto löschen.
- Die Karte (MapLibre) lädt erst, wenn man sie öffnet.

Ältere Beschreibung der einzelnen Teile:

- **Karte** (Start): ein Pin pro Halle und Tag, Datumsstreifen über 14 Tage,
  Filter «Freunde spielen», «Freunde gehen hin», «Neu für mich». Ein Pin
  öffnet ein Sheet mit den Spielen der Halle.
- **Spiele**: vorgemerkte Spiele und der Spielplan der nächsten 14 Tage,
  filterbar nach Sportart.
- **Spiel-Detail**: Teams, Zeit, Halle, Freunde, «Ich gehe hin» und
  «Einchecken» mit Schalter «Standort simulieren», danach Stempel und
  Punkte-Aufschlüsselung.
- **Spielbericht**: Nach einem eigenen Spiel hält man Resultat, persönliche
  Werte (im Unihockey Tore, Assists, Strafminuten) und eine Notiz fest. Im
  Feed gibt es pro Spiel einen Beitrag, auch wenn mehrere aus dem
  Freundeskreis berichten; Freunde können applaudieren.
- **Teilen und Einladen**: Jedes Spiel hat eine eigene Adresse
  (`/spiel/<id>`), die direkt im Spiel-Detail öffnet. Über den
  Teilen-Knopf lädt man Freunde in der App ein oder erzeugt eine Grafik
  (hochkant oder quadratisch) und gibt sie samt Link ans Teilen-Menü des
  Telefons weiter. Einladungen an mich stehen zuoberst im Feed.
- **Länder**: Die Sammlung zeigt Europa. Ein Land ist freigeschaltet, sobald
  man dort ein Spiel besucht hat (hellrot). Länder mit Detailkarte (Schweiz mit
  26 Kantonen, Deutschland mit 16 Bundesländern) sind erst komplett (rot), wenn
  alle Regionen gesammelt sind; Länder ohne Detailkarte gelten mit einem Besuch
  als komplett. Europa ist komplett mit allen 44 Ländern. Hallen im Ausland
  tragen `country` (ISO) und in `canton` die Region. Kartendaten: Natural Earth
  über world-atlas, Bundesländer aus deutschlandGeoJSON (DIVA-GIS); erzeugt mit
  `node scripts/generate-regions.mjs`.
- **Freundesprofil**: Punkte als zwei Balken (Freund gegen dich), Zahlen,
  «Als Nächstes» als Kartenbild mit Rolle (spielt oder schaut zu), weitere
  Spiele, Abmachungen, Kantonskarte, Abzeichen als Raster mit
  Fortschrittsring und die letzten Stempel zum Durchwischen.
- **Einchecken nur übers Plus**: Fanzone und Spiel-Detail sind zum Finden und Planen da («Ich gehe hin», «Abmachen»); eingecheckt wird über das Plus.
- **Fanzone-Karten**: Spiele als Bildkarten (Kartenausschnitt, Teams im Schleier: pink Freunde schauen zu, schwarz ein Freund spielt, grau sonst), oben rechts die möglichen Punkte, unten Liga, Bonus-Icons und Avatare mit Rolle. Oben «Für dich»: das lohnendste Spiel (Punkte plus Freunde) mit «Ich gehe hin».
- **Fanzone-Liste**: Oben wählt man «Meine Freunde» (alle Spiele, bei denen
  Freunde spielen oder hingehen, nach Tagen, Abmachungen zuoberst) oder «In
  der Nähe» (ein Tag aus dem Datumsstreifen, Umkreis 30 km mit Distanz). Darunter
  optional eine Sportart. Standort: echter, sonst Heimhalle, sonst Zürich.
  Die Karte nutzt dieselbe Auswahl und zeigt immer einen Tag.
- **Fussball-Kalender**: Links aus dem Matchcenter des FVRZ (Region Zürich,
  `matchcenter.fvrz.ch/…/calendar.asmx/Team?…&format=ics`) lassen sich wie
  bei Unihockey einfügen; Netlify reicht sie unter `/kalender/fvrz/` weiter.
  Ein leerer Kalender (Winterpause) meldet sich mit einem Hinweis.
- **Seiten**: Die Aktivität zeigt 8 Beiträge pro Seite, unten «Neuere» und «Ältere» statt endlos scrollen.
- **Feed-Karten**: Klar getrennt, oben Avatar mit Rollen-Marke (Trikot =
  gespielt, Fernglas = zugeschaut). Farbe des Schleiers: grün gewonnen, rot
  verloren, grau unentschieden, pink zugeschaut. Unten eine Zeile mit Liga,
  Bonus-Icons und wer sonst dort war.
- **Feed mit Bildern**: Jeder Beitrag hat ein Bild. Ohne Foto zeigt er einen
  Kartenausschnitt um die Halle mit rotem Punkt, darauf der Stempel. Darunter
  Teams und Resultat stehen unten im
  Bild, auf einem roten Schleier, der nach oben ausläuft. Darunter nur Liga, Satz und Bonus.
- **Belohnung**: Nach dem Einchecken über das Plus kommt ein eigener Moment:
  Stempel, hochzählende Punkte, die Punktezeilen nacheinander, neue
  Abzeichen und der Fortschritt zum nächsten.
- **Live-Ring**: In der Crew-Leiste haben Freunde, die gerade in einer Halle
  sind, einen roten Ring und stehen vorne.
- **Tabs**: Crew links, Fanzone (zuschauen: Liste oder Karte) rechts. Das
  Profil (Punkte, Sammlung, Teams, Konto) öffnet der eigene Avatar oben
  rechts. Genau in der Mitte das grosse Plus zum Posten:
  als Fan einchecken mit Foto vom Stadion oder Selfie und einem Satz, oder
  das eigene Spiel mit Spielbericht. Beides erscheint in der Crew. Alte Links
  `#/karte`, `#/spiele` und `#/team` werden umgeleitet.
- **Abmachen**: Im Spieldetail «Mit Freunden abmachen»: Treffpunkt festlegen
  und Freunde einladen. Alle Eingeladenen sehen die ganze Gruppe und den
  Treffpunkt (Tabelle `meetups`, Regel `private.in_meetup`). Offene
  Abmachungen stehen in der Crew, alle unter «Abgemacht» in der Fanzone.
- **Crew**: Startscreen und Herzstück. Oben die Crew mit Punkten (Tipp
  öffnet das Profil des Freundes), darunter «Jetzt» (wer gerade spielt oder
  zuschaut), «Diese Woche», dann die Aktivität mit Spielberichten und
  Check-ins. Eigene Teams filtern den Screen auf Teamkollegen. Freunde
  einladen und die Freundesliste liegen oben rechts.
- **Fotos**: Im Spielbericht lässt sich ein Foto anhängen. Es wird auf dem
  Gerät auf 1280 px verkleinert und erscheint randlos im Feed und im
  Spieldetail. Mit Konto liegt es im privaten Speicher `report-photos`,
  sichtbar nur für einen selbst und Freunde; in der Demo bleibt es lokal.
- **Vereine und Teams**: Im Profil unter «Team hinzufügen» wählt man
  Sportart, Verein und Team. Fehlt Verein oder Team, fügt man bei Unihockey
  den Kalender-Link aus dem Unihockey Hub ein: Verein, Team (Name und Liga
  aus dem Kalendernamen), Spiele und fehlende Hallen werden angelegt. Bei
  anderen Sportarten legt man das Team von Hand an (Sportart, Liga,
  Heimhalle), lädt Teamkollegen ein (in der App oder per Link
  `/team/<id>`) und erfasst den Spielplan: per Kalenderdatei (.ics) vom
  Verband oder Spiel für Spiel von Hand. Fehlende Hallen erfasst man mit
  Name, Ort und Standort auf der Karte.
- **Feed**: Check-ins und Spielberichte von mir und Freunden, kommende
  Spiele von Freunden.
- **Profil**: Punkte, Rangliste der Saison, eigene Werte aus den
  Spielberichten, Sammlung (Kantone auf der Schweizer Karte, Hallen,
  Sportarten, Ligen), Abzeichen.
- **Begrüssung**: Beim ersten Öffnen ohne Konto erklärt ein Screen mit
  Schweizer Karte, worum es geht. «Mitmachen» meldet ohne Passwort an,
  «Erst mal umschauen» öffnet die Demo mit Beispielfreunden.
- **Anmelden ohne Passwort**: Name und E-Mail eingeben, Supabase schickt
  einen Link («Your sign-in link»). Neue Konten entstehen dabei von selbst.
  Mit Passwort geht es weiterhin. Grenzen im Gratis-Plan: Supabase schickt
  ohne eigenen Mailserver höchstens zwei E-Mails pro Stunde und erlaubt
  keine eigenen Vorlagen. Mit eigenem SMTP-Server (z. B. Brevo) fallen
  beide Grenzen weg; dann kann die E-Mail auch einen Code zum Eintippen
  enthalten. Google und Apple brauchen eigene OAuth-Zugänge.
- **Öffentliche Spielseite**: Ein geteilter Link `/spiel/<id>` zeigt ohne
  Konto eine eigene Seite: Halle auf der Karte, Teams und Resultat, wie
  viele hingehen oder dort waren (nur Anzahlen, Funktion `match_crowd`)
  und «Mitmachen». Nach der
  Anmeldung landet man wieder beim Spiel. Demo-Spiele öffnen die Demo.
- **Link-Vorschau**: `index.html` hat Open-Graph-Angaben und ein
  Vorschaubild (`public/og.png`). Die Edge Function
  `netlify/edge-functions/link-preview.ts` setzt bei `/spiel/<id>`,
  `/i/<code>`, `/team/<id>` und `/t/<code>` Titel und Beschreibung ein
  (Datenbank-Funktion `og_info`), damit WhatsApp und Co. eine echte
  Vorschau zeigen.
- **Teilen-Bild**: Wie eine Feed-Karte: eigenes Foto oder die Halle auf der
  Karte, Schleier in der Farbe des Ausgangs (grün Sieg, rot Niederlage,
  pink als Fan), Teams und Resultat in Weiss, Stempel, Punkte. Hochkant für
  Storys oder quadratisch. Nach dem Check-in steht auf dem
  Belohnungs-Screen direkt «Teilen».
- **Startschritte**: Neue Konten sehen oben in der Crew drei Schritte: Team
  wählen, Freunde einladen, erstes Spiel vormerken. Erledigtes wird
  abgehakt; die Karte verschwindet, wenn alles erledigt oder ausgeblendet ist.

## Phase 2

Ergänzungen aus der Build-Spec, Phase 2 (`supabase/phase2.sql` enthält die
Datenbankänderungen; idempotent, nach `build-spec.sql` ausführen):

- **Spielseite** `/spiel/:id` in drei Zuständen (vorher, läuft, vorbei):
  Freunde, Treffpunkte, Statistik je Person, Fotos aus Berichten und
  Check-ins, Kommentare. Teamnamen öffnen die Teamseite.
- **Teamseite** `/team/:id`, offen aus dem Profil: Wappen und Farbe,
  Bilanz, nächste Spiele, Resultate, Tabelle (ab zwei Teams mit Daten) und
  Spielplan verwalten. Kein Kader, kein Team-Feed, keine Team-Einladung: Die
  App dreht sich um Freunde, nicht um die Leute im eigenen Team.
- **Spielerprofil**: Verlauf nach Saison, Saisonwerte je Team und Wettbewerb
  mit Umschalter, Karriere, Serie, Meilensteine (10/25/50/100 Spiele, erstes
  Tor bis 100, erster Hattrick).
- **Crew** (Profil → Crew): Anfragen und Ranglisten Gespielt, Tore/Punkte,
  Zugeschaut.
- **Tab «Sammlung»**: der Groundhopping-Pass mit Zahlen, nächsten Zielen,
  Länderkarten (Europa, Schweiz, Deutschland), Sportarten, einem Stempel pro
  besuchter Halle und den
  Fan-Abzeichen. Bei Freunden steht die Sammlung im Profil.
- **Saison-Rückblick** `/rueckblick/2026-27` als Bild hochkant oder quadratisch.
- **Team per Name**, Eishockey (Tore, Assists, Strafminuten, +/−, Paraden),
  **Anderes Spiel** (Freundschaftsspiel, Cup, Turnier, Plauschspiel),
  **Turniertage** (Tabs im Bericht, eine Karte im Feed), **Treffpunkt
  beitreten**, vier Tabs mit Plus in der Mitte, **Suche** mit Freundschaftsanfragen, Profilfoto
  nach der Anmeldung, Wappen auf Karten und Teilen-Bildern.
- **Übersetzung**: `src/i18n/de.json` und `t('schlüssel')`; Sprache aus
  `profiles.lang`. Bisher sind Navigation, Titel und die neuen Bereiche
  umgestellt, der Rest folgt schrittweise.

## Vorschläge und Folgen

`supabase/follow.sql`, idempotent, nach `open-teams.sql` und `moderation.sql`
ausführen, vor der App.

- **Vielleicht kennst du:** Freunde meiner Freunde, die meisten gemeinsamen
  zuerst (`friend_suggestions`). Steht unter «Freunde» und in der leeren Suche.
  Ausgeblendete Vorschläge merkt sich nur das Gerät.
- **Folgen** geht nur bei öffentlichem Profil und nur in eine Richtung. Wer
  folgt, sieht Spiele und Resultate, keine Fotos, Notizen und Check-ins. Beide
  Seiten können es beenden; auf privat gestellt, ruht es. Eine Freundschaft
  ersetzt es, eine Sperre löscht es.
- Wem ich folge, der steht in `world.friends` mit `followed`. Das zählt nicht
  für Freundespunkte, Rangliste und Einladungen.

## Wettkampf posten

`supabase/contests.sql`, idempotent, nach `moderation.sql` und `follow.sql`
ausführen, vor der App.

- **Sportwithme ist eine Wettkampf-App, kein Trainingstagebuch.** Ein Beitrag
  hängt immer an einem Spiel oder einem Wettkampf. Trainings, Läufe ohne
  Startnummer und Gym gehören nicht hinein.
- **Eigener Wettkampf** in jeder Sportart, ohne Team in der App (Plus-Menü,
  `src/screens/ContestForm.tsx`). Pflicht sind Name des Wettkampfs und Resultat.
  Die Sportart ist freier Text; die Vorschläge stehen in
  `src/domain/contests.ts`.
- **Derselbe Wettkampf** ist gleiche Sportart, gleicher Tag und gleicher Name
  (ohne Gross/Klein und Leerzeichen). So finden sich Freunde vom selben Anlass.
- **Wer sieht was:** Freunde alles. Teamkollegen und Folgende Sportart,
  Wettkampf, Tag und Resultat. Die Tabellen sind für die App gesperrt, gelesen
  und geschrieben wird nur über Funktionen (`crew_contests`, `save_contest`
  usw.).
- **Zählt nicht** für Bilanz, Punkte, Ranglisten und Rückblick. Das Profil zeigt
  die Anzahl pro Sportart im Kalenderjahr.
- **Ankündigen und anfeuern** kommen mit `supabase/cheer.sql`, siehe unten.
- Das Foto liegt unter `report-photos/<Konto>/sport-<Eintrag>.jpg` und geht beim
  Löschen mit. Meldungen laufen als `contest` über `private.meldungen`.

## Regeln, Datenschutz, Passwort

- **Seiten:** `/datenschutz`, `/regeln` und `/kontakt` gehen ohne Konto auf, in
  der App stehen sie unter Einstellungen (`src/public/LegalPage.tsx`). Name,
  Ort, Mailadresse und Mail-Dienst kommen aus `src/domain/operator.ts`; solange
  sie leer sind, fehlen diese Angaben auf den Seiten.
- **Wortfilter:** `supabase/moderation.sql` lehnt Beleidigungen in Namen,
  Notizen, Kommentaren und Teams ab. Weitere Wörter:
  `insert into private.blocked_words (word) values ('…');`
- **Meldungen bearbeiten**, im SQL-Editor von Supabase:
  `select * from private.meldungen;`, danach
  `select private.meldung_erledigen('<id>', true);` (`true` entfernt den
  Inhalt, `false` lässt ihn stehen). Die Bilddatei selbst löscht man unter
  Storage.
- **Passwort vergessen:** Die Mail enthält einen Code, keinen Link, weil ein
  Link im Browser statt in der App aufginge. Der Knopf erscheint erst, wenn
  `mailService` in `src/domain/operator.ts` steht. Vorher in Supabase einen
  SMTP-Dienst eintragen und bei «Reset password» die Vorlage
  `supabase/mails/passwort-vergessen.html` einsetzen.

## Punkte

| Anlass | Punkte |
| --- | --- |
| Spiel besucht | 10 |
| Neue Halle, einmalig | +15 |
| Neue Liga, einmalig | +20 |
| Neuer Kanton, einmalig | +25 |
| Neue Sportart, einmalig | +30 |
| Spiel eines Freundes | +10 |
| Freunde am selben Spiel eingecheckt | +5 pro Person, höchstens +15 |

Alle Ligen zählen gleich. Pro Tag werden höchstens drei Spiele gewertet.
Eigene Spiele geben keine Punkte, erscheinen aber bei Freunden. Die Regeln
stehen in `src/domain/scoring.ts` und sind getestet.

## Aufbau

```
src/
  data/      Datenzugriff: Schnittstelle (source.ts), lokale Umsetzung
             (local.ts), Beispieldaten (mock/), Kantonsumrisse (geo/)
  domain/    Typen, Datum, Punkteregeln, Abzeichen und die abgeleitete
             «Welt» (world.ts): Spiele mit Freunden, Stände, Rangliste, Feed
  state/     React-Kontexte für Daten und Oberfläche
  map/       MapLibre-Karte, Kartenstil, Pins und Pin-Gruppierung
  screens/   Karte, Spiele, Spiel-Detail, Feed, Profil
  ui/        Bausteine nach DESIGN.md
```

Die Screens kennen nur die Schnittstelle `DataSource` in
`src/data/source.ts`. Für Supabase braucht es eine zweite Umsetzung dieser
Schnittstelle und den Tausch einer Zeile in `src/data/index.ts`. Punkte und
Sammlung werden heute im Browser aus den Check-ins berechnet; mit Backend
gehört diese Rechnung auf den Server.

Das Designsystem steht in `DESIGN.md`. Die Bilder in `design-refs/` dienten
nur als Stilreferenz.

## Vereinfachungen

Daten und Konto

- Kein Login, kein Backend. Die Person «Robin Keller» und sechs Freunde
  sind fest vorgegeben. Robin spielt selbst Unihockey, zusammen mit Tim;
  drei weitere Freunde spielen in anderen Teams.
- Zusagen und Check-ins liegen im `localStorage` des Geräts. Die
  Beispieldaten hängen an der laufenden Woche; beginnt eine neue Woche,
  startet die Demo wieder beim Ausgangszustand. «Demo zurücksetzen» im
  Profil tut dasselbe von Hand.
- Hallen, Stadien, Vereine und Ligen gibt es wirklich. Spielpaarungen,
  Anspielzeiten, Resultate und teils die Liga-Zuteilung sind erfunden.
- Die Koordinaten der 31 Hallen sind von Hand erfasst und können einige
  hundert Meter danebenliegen.
- Rund 60 Spiele in den nächsten 14 Tagen, dazu acht Wochen Vergangenheit
  für Feed, Rangliste und Sammlung.
- Mit `?now=2026-12-15T10:00` in der Adresse lässt sich die Uhr der App
  stellen, zum Beispiel für Screenshots.

Check-in und Punkte

- Der Standort wird nicht gemessen. Der Schalter «Standort simulieren»
  ersetzt die Prüfung «in Hallennähe».
- Es gibt kein Zeitfenster: Einchecken geht auch Tage vor dem Spiel, damit
  sich die Demo jederzeit zeigen lässt. Im Feed steht dann die Zeit des
  Check-ins, nicht die des Spiels.
- Checke ich ein, gelten Freunde, die für dieses Spiel zugesagt haben, als
  ebenfalls eingecheckt. So lässt sich der Bonus «Freunde vor Ort» zeigen.
- Der Bonus «Spiel eines Freundes» zählt einmal pro Spiel, auch wenn
  mehrere Freunde spielen.
- Das vierte Spiel eines Tages gibt keine Punkte, auch keine Boni. Halle,
  Liga, Kanton und Sportart zählen trotzdem für die Sammlung.
- Die Saison ist nicht abgegrenzt: Die Rangliste zählt alle Check-ins der
  Beispieldaten.
- Ein Check-in lässt sich nicht zurücknehmen, ausser über «Demo
  zurücksetzen».

Konto und Backend (Supabase)

- Ohne Anmeldung zeigt die App die Demo mit Beispielfreunden aus lokalen
  Daten. Mit Konto kommen alle Daten aus Supabase (`src/data/remote.ts`).
  Die Wahl fällt beim Start; An- und Abmelden laden die App neu.
- Einrichtung: `supabase/setup.sql` einmal im SQL Editor des Projekts
  ausführen. Die Datei entsteht mit `node scripts/generate-setup.mjs` aus
  `supabase/schema.sql` und den Stammdaten der Demo. Die Spiele liegen
  relativ zur Woche, in der das SQL läuft, und veralten danach.
- Anmeldung mit E-Mail und Passwort. Für den PoC ist die Bestätigung per
  E-Mail im Projekt ausgeschaltet, weil der eingebaute Mailversand von
  Supabase nur an Mitglieder des Projekts schickt.
- Freunde wird man nur mit Zustimmung: über den persönlichen Link der
  anderen Person (`/i/<code>`) oder über eine Anfrage, die sie annimmt. Alte
  Links `/freund/<id>` schicken eine Anfrage. Die Freundschaft gilt in beide
  Richtungen.
- Teams sind offen: Alle können beitreten, alle haben dieselbe Rolle, und wer
  mitspielt, bearbeitet Name, Farbe, Wappen und Kalender-Link. Aus dem Kader
  nimmt man nur sich selbst und Plätze ohne Konto.
- Teamkollegen ohne Freundschaft sehen voneinander Spiele, Resultate mit
  Werten und wer spielt. Fotos, Notizen, Kommentare, Check-ins und Zusagen
  zum Zuschauen sehen nur Freunde.
- Ohne Konto sind Hallen, Ligen, Teams und Spiele lesbar, damit geteilte
  Spiel-Links funktionieren, aber nicht, wer sie erfasst hat, und weder
  Kalender-Links noch Team-Codes. Namen aller Konten sind für Angemeldete
  lesbar.
- Reihenfolge der SQL-Dateien in `supabase/` auf einer leeren Datenbank:
  `setup`, `build-spec`, `phase2`, `approx-venue`, `calendar-feed`,
  `feedback`, `guest-teams`, `invite-maybe`, `member-crest`, `report-team`,
  `basketball`, `open-teams`, `place-venue`, `calendar-sync`. Wer eine
  frühere nochmals ausführt, führt danach `open-teams`, `place-venue` und
  `calendar-sync` wieder aus. `calendar-cron` läuft einmal ganz am Schluss,
  wenn die Funktion «calendar» steht.
- Punkte rechnet weiterhin die App. Ein Check-in wird vom Server nicht
  geprüft (Zeit, Ort, Tageslimit); das muss vor einem echten Start auf den
  Server.
- Mit Konto gibt es keine automatischen Antworten auf Einladungen mehr; die
  Demo behält sie.

Vereine, Teams und Spielplan

- In der Demo liegt selbst Erfasstes (Vereine, Teams, Hallen, Spiele) nur
  auf diesem Gerät, mit Konto in Supabase. Der Team-Link öffnet das Team deshalb nur dort, wo es erfasst
  wurde; mit Backend gilt er für alle. Team-Einladungen kommen nirgends
  an: Zur Demo treten nach rund drei Sekunden zwei Eingeladene bei, eine
  Person lehnt ab.
- Ein Verein ist in der Demo kein eigener Datensatz, sondern die Teams mit
  demselben Namen. Es gibt keine Rollen, keine Dublettenprüfung über
  Tippfehler hinweg, kein Bearbeiten und kein Löschen von Erfasstem
  (ausser «Demo zurücksetzen»).
- Kalender-Abo: Den Link des Verbands (`webcal://…`) fügt man ein, die
  App holt den Kalender über die eigene Seite ab (`/kalender/…`,
  Weiterleitung in `netlify.toml`, im Entwicklungsserver in
  `vite.config.ts`). Browser dürften den Verbandsserver nicht direkt
  abfragen. Freigeschaltet ist nur swiss unihockey; weitere Verbände
  brauchen je eine Regel. Die Vorschau entsteht im Browser, geschrieben
  wird auf dem Server.
- Abgleich: Die Supabase-Funktion «calendar» (`supabase/functions/calendar`)
  holt den Kalender, ordnet zu (`src/domain/calendarImport.ts`, derselbe
  Code wie in der Vorschau) und schreibt alles mit einem Aufruf von
  `calendar_apply`: ganz oder gar nicht. Jedes Team ist alle sechs Stunden
  fällig; angestossen wird der Abgleich stündlich von der Datenbank
  (`supabase/calendar-cron.sql`), beim Öffnen der App und mit «Jetzt
  abgleichen». Bauen: `npm run functions`, dann `dist-functions/calendar.js`
  als Funktion «calendar» ohne JWT-Prüfung einspielen; das Konto prüft sie
  selbst. Sie braucht kein eigenes Geheimnis.
- Hat ein Team einen Kalender, kommen seine Termine nur von dort. Die
  Datenbank nimmt von der App keine kommenden Spiele an, auch nicht für den
  Gegner. Gespielte Spiele posten geht weiterhin. Den Link ersetzt man nur
  durch einen Kalender desselben Teams.
- Der Import liest Datum, Titel («Heim - Gast»), Ort, Koordinaten und die
  Spielnummer. Hallen werden über die Koordinaten zugeordnet (unter 150 m,
  bis 1 km bei gleichem Namen), sonst über den Namen. Fehlende Hallen
  legt die App mit Standort und Kanton aus dem Kalender an. Über die
  Spielnummer erkennt sie schon erfasste und verschobene Spiele; abgesagte
  Spiele, die aus dem Kalender verschwinden, bleiben stehen.
- Hallen ohne Koordinaten sucht die App in der Ortssuche des Bundes
  (`api3.geo.admin.ch`, Daten: swisstopo, frei mit Quellenangabe, ohne
  Schlüssel, direkt aus dem Browser). Hinaus gehen nur Hallenname, Ort und
  Strasse. Bewertet wird in `src/domain/hallSearch.ts`: Unklare Treffer setzt
  die App nie selbst, sondern fragt im Spieldetail nach. Fällt der Dienst aus,
  läuft der Import ohne Standort weiter.
- Den Standort setzt `place_venue` (`supabase/place-venue.sql`) für alle; wer
  angemeldet ist, kann ihn korrigieren.
- Ohne Link geht es mit Datei oder eingefügtem Text, solange das Team keinen Kalender verbunden hat. Zeiten ohne Zeitzone
  gelten als Schweizer Zeit, wiederkehrende Termine werden nicht
  aufgelöst. Einzelne Termine lassen sich vor dem Import nicht abwählen;
  ein Training im Kalender würde als Spiel importiert.
- Die erfundenen Beispielspiele bleiben neben importierten echten Spielen
  stehen, auch wenn dieselben Teams beteiligt sind.
- Hallen aus OpenStreetMap: `npm run venues` lädt die benannten
  Sportanlagen des Kantons Zürich und schreibt sie nach
  `src/data/mock/venues-osm.json` (Daten © OpenStreetMap-Mitwirkende,
  ODbL). Die Datei ist noch leer: Aus der Entwicklungsumgebung waren die
  Overpass-Server nicht erreichbar. Das Skript ist nur mit Testdaten
  geprüft, nicht gegen den echten Dienst.

Teilen und Einladen

- Einladungen kommen nirgends an, es gibt kein Backend. Zur Demo antworten
  nach rund drei Sekunden zwei Eingeladene mit «geht hin» und eine Person
  mit «kann nicht». Die Beispieldaten enthalten eine Einladung an mich.
- Eine Einladung lässt sich nicht zurückziehen, eine Antwort nicht ändern.
- «Bild teilen» braucht das Teilen-Menü des Geräts (Web Share mit
  Dateien, auf dem Telefon vorhanden). Ohne es wird das Bild gespeichert
  und der Link kopiert. In Instagram-Storys ist der Link nicht klickbar,
  er steht deshalb lesbar auf der Grafik.
- Der Link führt alle in dieselbe Demo mit demselben Demo-Konto. Einen
  Hinweis «In Sportwithme öffnen» für Leute ohne Konto und eine
  Link-Vorschau mit Bild gibt es noch nicht.

Spielberichte

- Ein Bericht entsteht nur von Hand, nicht automatisch nach dem Spiel. Er
  gibt keine Punkte; die Rangliste bleibt eine fürs Zuschauen.
- Die Werte werden nicht geprüft. Liegt kein offizielles Resultat vor,
  gilt das Resultat aus dem ersten Bericht, auch wenn ein zweiter Bericht
  ein anderes nennt.
- Erfasst werden drei persönliche Werte pro Sportart und eine Notiz. Keine
  Fotos, kein Spielverlauf, keine Werte für das ganze Team.
- Applaus gilt dem Beitrag zum Spiel, nicht einer einzelnen Person. Der
  eigene Applaus liegt nur auf diesem Gerät; neue Berichte bekommen ohne
  Backend keinen Applaus von Freunden.
- Ein Bericht lässt sich bearbeiten, aber nicht löschen.
- Der Hinweis «Dein Spiel ist vorbei» erscheint für das jüngste eigene
  Spiel der letzten 14 Tage ohne Bericht.

Oberfläche

- Vier Tabs: Karte, Spiele, Feed, Profil. Das Spiel-Detail ist kein Tab,
  sondern ein Sheet über dem jeweiligen Screen.
- Die drei Filter der Karte sind mit «oder» verknüpft.
- Ein Pin steht für eine Halle an einem Tag. Pins, die sich überdecken
  würden, werden zusammengefasst; Antippen zoomt hinein.
- Die Karte nutzt die freien Kacheln von OpenFreeMap. Ortsnamen in der
  Karte stehen in Noto Sans, weil die Kacheln nur diese Schrift liefern.
  Ohne Netz bleibt die Karte ausserhalb bereits geladener Ausschnitte leer.
- Feed ohne Fotos und Kommentare; die einzige Reaktion ist der Applaus auf
  Spielberichte. Freunde lassen sich nicht hinzufügen oder entfernen.
- Nur Deutsch, nur helles Farbschema.
- Abzeichen sind acht feste Regeln in `src/domain/badges.ts`.

Technik

- Das JavaScript-Bündel ist rund 1,6 MB gross (0,4 MB komprimiert), vor
  allem wegen MapLibre. Es wird nicht in Teile zerlegt und nachgeladen.
- Getestet sind Punkteregeln, Spielberichte und Pin-Gruppierung. Die Screens sind von Hand
  und mit einem Browser-Skript geprüft, nicht mit automatischen Tests im
  Repository.
- Auf Netlify im Gratis-Tarif erscheint unten rechts die Marke «Powered by
  Netlify». Sie lässt sich dort nicht ausblenden und läge über der
  Tab-Leiste und über «Einchecken». Die App rückt darum um die Höhe der
  Marke nach oben (`src/hostBadge.ts`). Lokal und ohne Marke ändert sich
  nichts.
- Geprüft in Chromium bei 390 × 844. Safari auf dem iPhone und Android-
  Geräte sind nicht getestet.

## Ankündigen und anfeuern

`supabase/cheer.sql`, idempotent, nach `contests.sql` ausführen, vor der App.
Wer `contests.sql` erneut ausführt, führt danach auch `cheer.sql` nochmals aus.

- **Angekündigt** ist ein Wettkampf ohne Resultat, bis ein Jahr im Voraus. Mit dem
  Resultat wird daraus ein Beitrag. Ohne Resultat verschwindet er 60 Tage nach
  dem Wettkampf.
- **Anfeuern** geht bei Spielen (`cheers`) und Wettkämpfen (`contest_cheers`), mit
  freiwilligem Satz bis 80 Zeichen. Den Satz lesen nur die angefeuerte Person
  und die gemeinsamen Freunde. Er läuft durch den Wortfilter und lässt sich melden.
- Die Tabellen `contest_cheers` und `cheer_words` sind für die App gesperrt; alles
  läuft über `cheer_contest`, `cheer_player` und `cheer_lines`.
- **Kalender-Abo:** Angekündigte Wettkämpfe stehen in der App im Kalender, aber
  noch nicht im Abo fürs Handy.

## Mitteilungen

Web-Push, ohne fremden Dienst. Reihenfolge beim Einspielen: `supabase/push.sql`
(nach `cheer.sql`), Funktion «push» (`npm run functions`, dann
`dist-functions/push.js` ohne JWT-Prüfung), App, zuletzt `supabase/push-cron.sql`.

- **Ablauf:** Trigger und `private.push_plan` legen Zeilen in
  `private.push_queue`. Jede Minute schaut die Datenbank nach und ruft die Funktion
  nur, wenn etwas fällig ist. `push_take` prüft jede Zeile nochmals: Was
  zurückgenommen, gelöscht, blockiert oder abgestellt ist, geht nicht raus.
- **Schlüssel:** Das Schlüsselpaar legt die Funktion beim ersten Lauf selbst an
  (`private.push_keys`). Geht es verloren, müssen sich alle Geräte neu anmelden; das
  macht die App beim nächsten Start von selbst.
- **Zeiten** gelten in Schweizer Zeit: Einsätze ab 9 Uhr am selben Tag, vor 9:30
  und ohne Startzeit am Vorabend ab 18 Uhr.
- **iPhone:** nur, wenn die App auf dem Home-Bildschirm liegt (ab iOS 16.4).
- **App Store:** Die Hülle fürs iPhone braucht später einen eigenen Versandweg
  (APNs). Anlässe, Texte und Zeitplan bleiben, dazu kommt nur ein weiterer Gerätetyp.
- **Grenzen:** «War nicht dabei» liegt nur auf dem Gerät; «Wie lief es?» fragt nach
  einem Spiel darum alle im Kader, einmal.
