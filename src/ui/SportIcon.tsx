import { Basketball, PersonSimpleThrow, Snowflake, SoccerBall, Volleyball, type IconProps } from '@phosphor-icons/react'
import type { SVGProps } from 'react'
import { SPORT_LABEL, type Sport } from '../domain/types'

/**
 * Unihockey: Stock mit gebogener Schaufel und gelochter Ball. Eigene Zeichnung
 * im Raster der Phosphor-Icons (256er Fläche, Strich 16), weil Phosphor nur
 * Eishockey-Stöcke hat.
 */
function Floorball({ size = 24, color = 'currentColor', weight: _weight, mirrored, className, ...rest }: IconProps) {
  void _weight
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill={color}
      className={className}
      style={mirrored ? { transform: 'scale(-1, 1)' } : undefined}
      {...(rest as SVGProps<SVGSVGElement>)}
    >
      <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
        <line x1="184" y1="24" x2="122" y2="164" strokeWidth="16" />
        <path d="M122 164 Q102 212 30 210" strokeWidth="30" />
        <circle cx="192" cy="186" r="44" strokeWidth="16" />
      </g>
      <circle cx="175" cy="174" r="11" />
      <circle cx="209" cy="174" r="11" />
      <circle cx="192" cy="203" r="11" />
    </svg>
  )
}

const ICON = {
  unihockey: Floorball,
  fussball: SoccerBall,
  handball: PersonSimpleThrow,
  volleyball: Volleyball,
  eishockey: Snowflake,
  basketball: Basketball,
} as const

export function SportIcon({ sport, ...props }: { sport: Sport } & IconProps) {
  const Icon = ICON[sport]
  return <Icon aria-label={SPORT_LABEL[sport]} {...props} />
}
