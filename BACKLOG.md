# Backlog

Ideen und offene Punkte, die besprochen, aber noch nicht gebaut sind. Neueste
zuoberst. Was gebaut ist, steht in DESIGN.md unter «Änderungen».

## Als Nächstes möglich

- **Spielplan ohne Link (swiss unihockey).** Team suchen, Spielplan direkt
  übernehmen. Braucht einen API-Schlüssel von swiss unihockey; ohne Schlüssel
  antwortet api-v2.swissunihockey.ch mit 401.
- **Saisonziele und Rekorde** auf der Spielerkarte.
- **Teilen-Bild für Fans** (Check-in, gesammelte Hallen).
- **Einladungstext für Testpersonen**, zum Verschicken per WhatsApp.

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
  setzen. Gehört zusammen mit Push gebaut.
- **Mailversand einrichten.** «Passwort vergessen» ist gebaut, braucht aber
  einen eigenen SMTP-Dienst in Supabase und die Vorlage aus `supabase/mails`.
- **Fotos prüfen.** Der Filter liest nur Text; Bilder lassen sich melden, aber
  nicht von selbst erkennen.
- Push-Benachrichtigungen (Einladungen, Resultate der Crew).
- E-Mails: Bestätigung bei der Anmeldung, deutsche Vorlagen in Supabase,
  Versand über einen eigenen SMTP-Dienst.
- Version für App Store und Play Store.

## Kalender-Anleitung
- Fussball: Bildschirmfotos fehlen noch; das Matchcenter des FVRZ blockt automatische Zugriffe (Cloudflare). Unihockey: Bilder aus der offiziellen PDF-Anleitung, bei einem App-Update prüfen.
- Volleyball-Link (volleymanager.volleyball.ch) ist ungetestet; nach dem Deploy mit einem echten Team prüfen.
- Handball liefert nur eine Datei ohne Abo: Ein Weg zum automatischen Nachführen wäre die Matchcenter-API des SHV.
- Orte aus Kalendern ohne Koordinaten (Eishockey, Handball) stehen nicht auf der Karte; später Standort nachtragen lassen.
- Basketball (basketplan.ch): Hallen kommen ohne Koordinaten. basketplan hat eine Hallensuche mit Adresse; später für die Karte nutzen.
- Weitere Sportarten: Wünsche kommen über «Meine Sportart fehlt» in die Tabelle feedback (screen = 'sportart'). Kandidaten: Faustball, Korbball, Inlinehockey, Rollhockey.
