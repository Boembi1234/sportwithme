# Backlog

Ideen und offene Punkte, die besprochen, aber noch nicht gebaut sind. Neueste
zuoberst. Was gebaut ist, steht in DESIGN.md unter «Änderungen».

## Bis zur Veröffentlichung

Reihenfolge von oben nach unten. In Klammern steht, wer dran ist: **Du** heisst
Betreiber (Konten, Verträge, Entscheide), **Claude** heisst Code. Die Nummern
dienen zum Verweisen («mach 1.4»).

### 1. Vor den ersten Testteams

- [ ] **1.1 Kontaktangaben (Du).** Name oder Firma, Ort und E-Mail für
  /datenschutz und /kontakt. Danach (Claude) in `src/domain/operator.ts`
  eintragen. Apple verlangt öffentliche Kontaktangaben.
- [ ] **1.2 Eigene Domain (Du).** Für Mailversand, Links und Stores.
- [ ] **1.3 Mail-Dienst (Du).** Dienst wählen (Empfehlung: Brevo), Domain dort
  bestätigen, SMTP-Zugang in Supabase eintragen.
- [ ] **1.4 «Passwort vergessen» einschalten (Claude, nach 1.3).** Gebaut, aber
  ausgeblendet: Vorlage aus `supabase/mails` übernehmen, `mailService` setzen,
  mit einem echten Konto prüfen. Bis dahin ist ein vergessenes Passwort
  endgültig.
- [ ] **1.5 Beschreibung und Vorschau-Text (Claude).** `index.html` und das
  Manifest sprechen noch von «Groundhopping»; so erscheint der Link in
  WhatsApp. An «Sieh, wann deine Freunde spielen» angleichen.
- [ ] **1.6 Probelauf auf echten Handys (Du).** iPhone und Android, mit echtem
  Konto: anmelden, Team verbinden, Resultat posten, Foto, Konto löschen.
- [ ] **1.7 Einladungstext für Testpersonen (Claude).** Zum Verschicken per
  WhatsApp.

### 2. Testlauf mit 3 bis 5 Teams

- [ ] **2.1 Teams gewinnen (Du).** Pro Team eine Person, die den Spielplan
  verbindet und den Link in den Teamchat stellt.
- [ ] **2.2 Meldungen und Feedback ansehen (Du).** Es gibt keine
  Benachrichtigung; Meldungen stehen in der Ansicht `private.meldungen`,
  Feedback in der Tabelle `feedback`. Apple verlangt zeitnahe Antworten.
- [ ] **2.3 Benachrichtigung bei neuen Meldungen (Claude, nach 1.3).** Eine
  Mail an den Betreiber, damit nichts liegen bleibt.
- [ ] **2.4 Entscheid nach drei bis vier Wochen (Du).** Tragen die Teams noch
  Resultate ein? Erst dann lohnt sich Werbung.

### 3. Vor der Werbung

- [ ] **3.1 Grenze bei 1000 Teams, Hallen und Kader-Einträgen (Claude).** Die Abfragen in
  `src/data/remote.ts` verlangen 10000 Zeilen, der Server liefert höchstens
  1000. Darüber fehlen Teams und ihre Spiele ohne Meldung. Geschätzt erreicht
  bei rund 100 verbundenen Teams.
- [ ] **3.2 Nur laden, was man braucht (Claude).** Heute lädt jedes Gerät alle
  Teams, Hallen und Spiele der ganzen App. Umbauen auf eigene Teams, Teams der
  Freunde und die sichtbare Karte. Löst 3.1 dauerhaft.
- [ ] **3.3 E-Mail bei der Anmeldung bestätigen (Claude, nach 1.3).** Heute kann
  man sich mit einer fremden Adresse anmelden.
- [ ] **3.4 Schutz vor Massen-Anmeldungen (Claude, Schlüssel von dir).** Ein
  Captcha in Supabase einschalten.
- [ ] **3.5 Fehler aus der App sammeln (Claude).** Abstürze auf fremden Handys
  sehen wir heute nicht.
- [ ] **3.6 Sicherungen prüfen (Du, mit Claude).** Die Abfrage bei Supabase
  zeigte keine Sicherung an. Im Dashboard nachsehen und einmal eine
  Wiederherstellung üben.
- [ ] **3.7 Recht (Du).** Datenschutz und Regeln juristisch ansehen lassen,
  Mindestalter 13 bestätigen, Namen «Sportwithme» auf Markenrechte prüfen.

### 4. App Store und Play Store

- [ ] **4.1 Angaben zu den Konten (Du).** Entwicklerkonten sind vorhanden.
  Offen: Läuft das Google-Konto privat oder auf eine Firma, und seit wann?
- [ ] **4.2 Push-Benachrichtigungen (Claude, Schlüssel von dir).** Einladung,
  Spiel in Kürze, Resultat vom Team. Braucht einen APNs-Schlüssel (Apple) und
  ein Firebase-Projekt (Google), dazu Einstellungen zum Abschalten. Apple lehnt
  Apps ab, die nur eine verpackte Website sind; Push hilft dagegen.
- [ ] **4.3 App-Hülle für iPhone und Android (Claude).** Mit Kamera, Teilen,
  App-Symbol, Startbild und Texten für die Berechtigungen.
- [ ] **4.4 Links öffnen die App (Claude, nach 1.2 und 4.3).** Einladungen und
  Spiele direkt in der App statt im Browser.
- [ ] **4.5 iPhone-Build (Du).** Mac mit Xcode oder ein Build-Dienst; dort
  signieren und hochladen.
- [ ] **4.6 Store-Einträge (Claude Entwurf, Du Freigabe).** Name, Beschreibung,
  Bilder, Altersfreigabe, Datenschutzangaben, Testkonto für die Prüfung.
- [ ] **4.7 Datenschutz nachführen (Claude, nach 1.3 und 4.2).** Mail-Dienst und
  Push-Anbieter ergänzen.
- [ ] **4.8 Testphase (Du).** TestFlight für iPhone. Google verlangt bei
  privaten Konten, die nach dem 13. November 2023 erstellt wurden, 12
  Testpersonen während 14 Tagen am Stück. Ob Firmenkonten ausgenommen sind, in
  der Play Console prüfen.
- [ ] **4.9 Einreichen (Du).** Eine Ablehnung in der ersten Runde einplanen.

### Schon erledigt

Konto löschen in der App, Inhalte melden, Personen blockieren, Wortfilter,
Seiten für Datenschutz, Regeln und Kontakt, Folgen und Vorschläge, Resultate
fürs ganze Team.

## Der Weg weiter

Schritt 1 (ankündigen, anfeuern, Home, Maskottchen) ist gebaut.

- [ ] **Schritt 2: Mitteilungen** (siehe 4.2). «Luca schwingt um 13 Uhr», «Sara
  feuert dich an», «Wie lief es?». Erst damit kommt jemand zur rechten Zeit
  zurück.
- [ ] **Schritt 3: Testlauf** (siehe 2) mit einem Team und ein paar Schwingern.
- [ ] **Schritt 4: Sonntagsrückblick, Name, App Store.**

## Als Nächstes möglich

- **Angekündigte Wettkämpfe im Kalender-Abo.** In der App stehen sie im
  Kalender, im abonnierten Handy-Kalender noch nicht.

- **Spielplan ohne Link (swiss unihockey).** Team suchen, Spielplan direkt
  übernehmen. Braucht einen API-Schlüssel von swiss unihockey; ohne Schlüssel
  antwortet api-v2.swissunihockey.ch mit 401.
- **Saisonziele und Rekorde** auf der Spielerkarte.
- **Teilen-Bild für Fans** (Check-in, gesammelte Hallen).

## Kleinigkeiten

- «Halle erfassen» startet die Karte immer bei Zürich und mit Kanton ZH.
  Besser: zum eingegebenen Ort springen und den Kanton daraus ableiten.
- Spiele, die aus dem Kalender verschwinden (abgesagt, zurückgezogen),
  bleiben im Spielplan stehen. Der Abgleich könnte sie erkennen und als
  abgesagt zeigen.
- Die Rückgängig-Meldung liegt im Spieldetail kurz über den Knöpfen unten
  (fünf Sekunden). Meldung über einer Sheet-Fusszeile anheben.
- Ein im Einstieg angelegtes Team hat «Liga offen». Ein späterer
  Kalender-Import setzt die Liga nicht nach.
- Teams, die im schnellen Formular eingetippt werden, bleiben Gast-Teams und
  stehen nicht unter «Meine Teams».

## Für die finale Phase

- **Erinnern an offene Einladungen (Glocke).** Unter «Einladungen», Tab
  «Gesendet», pro Person ohne Antwort eine Glocke «Erinnern», dazu «Alle
  Offenen erinnern». Wirkung: Die Einladung springt bei der Person zuoberst
  unter «Erhalten» mit «Lena erinnert dich», die Zahl am Home-Tab
  zählt sie wieder; danach optional das Teilen-Menü mit fertigem
  WhatsApp-Text («Kommst du am Sa ans Spiel GC gegen Basel? Antworte hier:
  Link»). Pro Person höchstens einmal pro Tag, danach grau mit «erinnert vor
  3 Std.». Braucht in `invitations` eine Spalte `reminded_at` (und
  `created_at` für «seit 2 Tagen»), RLS: nur wer eingeladen hat, darf sie
  setzen. Gehört zusammen mit Push (4.2) gebaut.
- **Fotos prüfen.** Der Filter liest nur Text; Bilder lassen sich melden, aber
  nicht von selbst erkennen.

## Kalender-Anleitung
- Fussball: Bildschirmfotos fehlen noch; das Matchcenter des FVRZ blockt automatische Zugriffe (Cloudflare). Unihockey: Bilder aus der offiziellen PDF-Anleitung, bei einem App-Update prüfen.
- Volleyball-Link (volleymanager.volleyball.ch) ist ungetestet; nach dem Deploy mit einem echten Team prüfen.
- Handball liefert nur eine Datei ohne Abo: Ein Weg zum automatischen Nachführen wäre die Matchcenter-API des SHV.
- Orte aus Kalendern ohne Koordinaten (Eishockey, Handball) stehen nicht auf der Karte; später Standort nachtragen lassen.
- Basketball (basketplan.ch): Hallen kommen ohne Koordinaten. basketplan hat eine Hallensuche mit Adresse; später für die Karte nutzen.
- Weitere Sportarten für Teams (eigene Wettkämpfe gehen in jeder Sportart): Wünsche kommen über «Meine Sportart fehlt» in die Tabelle feedback (screen = 'sportart'). Kandidaten: Faustball, Korbball, Inlinehockey, Rollhockey.
