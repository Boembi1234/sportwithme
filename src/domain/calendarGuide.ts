import type { Sport } from './types'

export type GuideStep = { text: string; shot?: string }
export type CalendarGuideInfo = {
  /** Wo man den Kalender holt */
  federation: string
  /** Startseite zum Öffnen in neuem Tab */
  url: string
  /** Beschriftung des Knopfs, sonst «<Host> öffnen» */
  openLabel?: string
  /** Was man am Schluss hat: einen Abo-Link oder eine Datei */
  result: 'link' | 'file'
  /** Beispiel für das Eingabefeld */
  placeholder?: string
  steps: GuideStep[]
  /** Hinweis unter den Schritten */
  note?: string
}

/**
 * Schritt-für-Schritt-Anleitung pro Verband. Die Bildschirmfotos in
 * `public/guide` sind auf dem Handy nachgeklickt (Dezember 2026); die
 * markierte Stelle ist bronze umrandet. Unihockey läuft nur noch über die
 * App; die Bilder stammen aus der offiziellen Anleitung des Verbands.
 * Fussball liess sich von hier aus nicht aufnehmen und kommt ohne Bilder.
 * Basketball (basketplan.ch) ist am Computer aufgenommen, die Seite hat keine Handy-Ansicht.
 */
export const CALENDAR_GUIDE: Record<Sport, CalendarGuideInfo> = {
  unihockey: {
    federation: 'swiss unihockey',
    // Öffnet die App, ohne App den App Store oder Google Play
    url: 'https://swissunihockey.app.link',
    openLabel: 'App Swiss Unihockey öffnen',
    result: 'link',
    placeholder: 'webcal://api-hub.swissunihockey.ch/…',
    steps: [
      { text: 'Lade die App «Swiss Unihockey» und öffne sie. Der Knopf oben führt dich hin.' },
      { text: 'Tipp unten auf «Entdecken» und such dein Team.', shot: 'unihockey-1.webp' },
      { text: 'Tipp beim Team auf «Spiele» und dann oben rechts auf das Kalender-Symbol.', shot: 'unihockey-2.webp' },
      { text: 'Tipp auf «Andere(s) / manuell» und kopier den Link.', shot: 'unihockey-3.webp' },
      { text: 'Komm hierher zurück und füg den Link unten ein.' },
    ],
    note: 'Bilder aus der offiziellen Anleitung von swiss unihockey.',
  },
  fussball: {
    federation: 'Fussballverband Region Zürich',
    url: 'https://matchcenter.fvrz.ch/',
    result: 'link',
    placeholder: 'https://matchcenter.fvrz.ch/…format=ics',
    steps: [
      { text: 'Öffne das Matchcenter des FVRZ und such deinen Verein.' },
      { text: 'Tipp auf dein Team und öffne den Spielplan.' },
      { text: 'Halte den Kalender-Link gedrückt und wähl «Link kopieren». Er endet mit format=ics.' },
      { text: 'Komm hierher zurück und füg den Link unten ein.' },
    ],
    note: 'Andere Regionalverbände: Lade den Spielplan als Kalenderdatei herunter und wähl sie unten aus.',
  },
  eishockey: {
    federation: 'Swiss Ice Hockey',
    url: 'https://www.sihf.ch/de/game-center',
    result: 'link',
    placeholder: 'https://www.sihf.ch/umbraco/…',
    steps: [
      { text: 'Öffne sihf.ch/de/game-center und tipp unten auf «Ligen & Teams».', shot: 'eishockey-1.webp' },
      { text: 'Such deinen Verein und tipp auf dein Team in der richtigen Liga.', shot: 'eishockey-2.webp' },
      { text: 'Tipp auf «Spielplan».', shot: 'eishockey-3.webp' },
      { text: 'Tipp unten rechts auf das Download-Symbol.', shot: 'eishockey-4.webp' },
      { text: 'Tipp auf «Abo-Link kopieren».', shot: 'eishockey-5.webp' },
      { text: 'Sobald «Link kopiert!» steht: zurück hierher und den Link unten einfügen.', shot: 'eishockey-6.webp' },
    ],
  },
  volleyball: {
    federation: 'Swiss Volley',
    url: 'https://www.volleyball.ch/',
    result: 'link',
    placeholder: 'https://volleymanager.volleyball.ch/iCal/…',
    steps: [
      { text: 'Öffne volleyball.ch und tipp oben rechts auf das Menü.', shot: 'volleyball-1.webp' },
      { text: 'Tipp auf «Game Center».', shot: 'volleyball-2.webp' },
      { text: 'Scroll nach unten und tipp auf «Vereine».', shot: 'volleyball-3.webp' },
      { text: 'Such deinen Verein und tipp darauf.', shot: 'volleyball-4.webp' },
      { text: 'Tipp auf «Team:» und wähl deine Mannschaft.', shot: 'volleyball-5.webp' },
      { text: 'Halte «Alle angesetzten Spiele … (ICS)» gedrückt und wähl «Link kopieren». Dann zurück hierher und unten einfügen.', shot: 'volleyball-6.webp' },
    ],
  },
  handball: {
    federation: 'Handball Schweiz',
    url: 'https://www.handball.ch/',
    result: 'file',
    steps: [
      { text: 'Öffne handball.ch und tipp oben auf «Menü».', shot: 'handball-1.webp' },
      { text: 'Wechsle auf «Matchcenter» und tipp auf «Suchen».', shot: 'handball-2.webp' },
      { text: 'Gib bei «Vereinsname» deinen Verein ein und tipp auf «Suchen».', shot: 'handball-3.webp' },
      { text: 'Tipp auf deinen Verein.', shot: 'handball-4.webp' },
      { text: 'Tipp auf «Zum Verein».', shot: 'handball-5.webp' },
      { text: 'Tipp auf deine Mannschaft.', shot: 'handball-6.webp' },
      { text: 'Tipp auf «Spiele».', shot: 'handball-7.webp' },
      {
        text: 'Wichtig: Stell «Datum von» auf den Saisonstart und «Datum bis» aufs Saisonende. Dann tipp aufs Kalendersymbol rechts, die Datei wird geladen.',
        shot: 'handball-8.webp',
      },
      { text: 'Komm hierher zurück und wähl die Datei unten aus.' },
    ],
    note: 'Handball Schweiz bietet kein Abo. Neue oder verschobene Spiele holst du später auf der Teamseite mit einer neuen Datei.',
  },
  basketball: {
    federation: 'Swiss Basketball',
    url: 'https://www.basketplan.ch/findAllLeagueHoldings.do?perspective=de_default',
    openLabel: 'basketplan.ch öffnen',
    result: 'link',
    placeholder: 'https://www.basketplan.ch/exportTeamGamesICAL.do?teamId=…',
    steps: [
      { text: 'Wähl bei «Verband» deinen Regionalverband, für die Nationalliga «SWB».', shot: 'basketball-1.webp' },
      { text: 'Such deine Meisterschaft und tipp rechts aufs Kalender-Symbol «Spielplan».', shot: 'basketball-2.webp' },
      { text: 'Tipp im Spielplan auf den Namen deines Teams.', shot: 'basketball-3.webp' },
      {
        text: 'Halt oben rechts das Kalender-Symbol mit dem grünen Pfeil gedrückt und wähl «Link kopieren».',
        shot: 'basketball-4.webp',
      },
      { text: 'Komm hierher zurück und füg den Link unten ein.' },
    ],
    note: 'Lädt dein Handy beim Tippen eine Datei, geht auch das: Wähl die Datei unten aus. Mit dem Link kommen neue Spiele aber von selbst dazu.',
  },

}
