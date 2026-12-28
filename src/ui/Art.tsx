import type { Sport } from '../domain/types'

/**
 * 3D-Bilder im Knetstil aus `public/art`. Sie haben einen weissen Grund;
 * `mix-blend-multiply` lässt ihn auf hellen Flächen verschwinden. Nur auf
 * hellen Flächen einsetzen, nie auf dunklen Karten.
 */
export type ArtName =
  | 'welcome'
  | 'tour-freunde'
  | 'tour-posten'
  | 'tour-naehe'
  | 'tour-einladen'
  | 'tour-sammeln'
  | 'tour-start'
  | 'feier'
  | 'leer-freunde'
  | 'leer-kalender'
  | 'leer-stempel'

export type ArtIcon = 'pokal' | 'medaille' | 'megafon' | 'fernglas' | 'freunde' | 'team' | 'kalender' | 'sprechblase' | 'pin'

/** Szene, z. B. in der Einführung oder bei einem leeren Zustand */
export function Art({ name, className = '' }: { name: ArtName; className?: string }) {
  return <img src={`/art/${name}.webp`} alt="" aria-hidden draggable={false} className={`mx-auto block object-contain mix-blend-multiply ${className}`} />
}

/**
 * Das Murmeltier, freigestellt: Es geht auch auf dunklen Karten. Es pfeift, wenn
 * Freunde antreten, jubelt, fragt nach dem Resultat, zeigt eine Medaille oder schläft.
 */
export function Murmel({ name, className = '' }: { name: 'pfeift' | 'jubelt' | 'fragt' | 'medaille' | 'schlaeft'; className?: string }) {
  return <img src={`/art/murmel-${name}.webp`} alt="" aria-hidden draggable={false} className={`block object-contain ${className}`} />
}

/** Kleines 3D-Icon anstelle eines Strichsymbols */
export function ArtGlyph({ name, size = 40, className = '' }: { name: ArtIcon; size?: number; className?: string }) {
  return <img src={`/art/icon-${name}.webp`} alt="" aria-hidden width={size} height={size} draggable={false} className={`shrink-0 mix-blend-multiply ${className}`} />
}

/** Sportart als 3D-Icon */
export function SportArt({ sport, size = 48, className = '' }: { sport: Sport; size?: number; className?: string }) {
  return <img src={`/art/sport-${sport}.webp`} alt="" aria-hidden width={size} height={size} draggable={false} className={`shrink-0 mix-blend-multiply ${className}`} />
}
