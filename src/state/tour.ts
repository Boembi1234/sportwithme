/** Gesetzt, sobald jemand die Einführung gesehen oder übersprungen hat */
export const SEEN_TOUR = 'sportwithme:tour'

/** Beim allerersten Öffnen auf der Startseite; Links zu Freunden oder Spielen gehen direkt dorthin */
export function shouldTour() {
  return !localStorage.getItem(SEEN_TOUR) && window.location.pathname === '/'
}
