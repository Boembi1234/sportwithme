import { Hockey, PersonSimpleThrow, Snowflake, SoccerBall, Volleyball, type IconProps } from '@phosphor-icons/react'
import { SPORT_LABEL, type Sport } from '../domain/types'

const ICON = {
  unihockey: Hockey,
  fussball: SoccerBall,
  handball: PersonSimpleThrow,
  volleyball: Volleyball,
  eishockey: Snowflake,
} as const

export function SportIcon({ sport, ...props }: { sport: Sport } & IconProps) {
  const Icon = ICON[sport]
  return <Icon aria-label={SPORT_LABEL[sport]} {...props} />
}
