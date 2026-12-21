import type { Sport } from './types'

export type GuideStep = { text: string; shot?: string }
export type CalendarGuideInfo = {
  /** Wo man den Kalender holt */
  federation: string
  /** Startseite zum Öffnen in neuem Tab */
  url: string
  /** Was am Schluss in der Zwischenablage ist */
  result: 'link' | 'file'
  steps: GuideStep[]
}

/**
 * Schritt-für-Schritt-Anleitung pro Verband, mit Bildschirmfotos aus
 * `public/guide`. Die Wege sind auf dem Handy nachgeklickt.
 */
export const CALENDAR_GUIDE: Record<Sport, CalendarGuideInfo> = {
  unihockey: {
    federation: 'swiss unihockey',
    url: 'https://www.swissunihockey.ch/de/',
    result: 'link',
    steps: [
      { text: 'Öffne swissunihockey.ch und such oben deinen Verein.' },
      { text: 'Wähl dein Team aus der Liste des Vereins.' },
      {
        text: 'Tipp beim Spielplan auf «Kalender abonnieren» und kopier den Link.',
      },
      { text: 'Komm zurück und füg den Link unten ein.' },
    ],
  },
  fussball: {
    federation: 'FVRZ Matchcenter',
    url: 'https://matchcenter.fvrz.ch/',
    result: 'link',
    steps: [
      { text: 'Öffne das Matchcenter des FVRZ und such deinen Verein.' },
      { text: 'Wähl dein Team.' },
      {
        text: 'Tipp beim Spielplan auf das Kalender-Symbol und kopier den Link.',
      },
      { text: 'Komm zurück und füg den Link unten ein.' },
    ],
  },
  handball: {
    federation: 'Handball Schweiz',
    url: 'https://www.handball.ch/',
    result: 'file',
    steps: [
      { text: 'Öffne handball.ch und such dein Team.' },
      { text: 'Lade beim Spielplan die Kalenderdatei (.ics) herunter.' },
      { text: 'Komm zurück und wähl die Datei unten aus.' },
    ],
  },
  volleyball: {
    federation: 'Swiss Volley',
    url: 'https://www.volleyball.ch/',
    result: 'file',
    steps: [
      { text: 'Öffne volleyball.ch und such dein Team.' },
      { text: 'Lade beim Spielplan die Kalenderdatei (.ics) herunter.' },
      { text: 'Komm zurück und wähl die Datei unten aus.' },
    ],
  },
  eishockey: {
    federation: 'Swiss Ice Hockey',
    url: 'https://www.sihf.ch/',
    result: 'file',
    steps: [
      { text: 'Öffne sihf.ch und such dein Team.' },
      { text: 'Lade beim Spielplan die Kalenderdatei (.ics) herunter.' },
      { text: 'Komm zurück und wähl die Datei unten aus.' },
    ],
  },
}
