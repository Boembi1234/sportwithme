import {
  Barbell,
  Boat,
  Golf,
  Horse,
  Mountains,
  PersonSimpleBike,
  PersonSimpleHike,
  PersonSimpleRun,
  PersonSimpleSki,
  PersonSimpleSnowboard,
  PersonSimpleSwim,
  PersonSimpleTaiChi,
  PingPong,
  Sneaker,
  TennisBall,
  Snowflake,
  type Icon,
  type IconProps,
} from '@phosphor-icons/react'
import { sportKey } from '../domain/activities'
import { SPORT_LABEL, type Sport } from '../domain/types'
import { SportIcon } from './SportIcon'

/** Wortteile, an denen man eine frei getippte Sportart erkennt */
const HINTS: [RegExp, Icon][] = [
  [/langlauf|^ski|skitour/, PersonSimpleSki],
  [/snowboard/, PersonSimpleSnowboard],
  [/eiskunst|eislauf|schlittschuh/, Snowflake],
  [/lauf|jogg|marathon|leichtathletik|triathlon|sprint|^ol$/, PersonSimpleRun],
  [/velo|^rad|bike/, PersonSimpleBike],
  [/schwimm|tauch|wasserball/, PersonSimpleSwim],
  [/wander|spazier|walking/, PersonSimpleHike],
  [/kletter|boulder|berg/, Mountains],
  [/tischtennis|pingpong/, PingPong],
  [/tennis|padel|squash|badminton/, TennisBall],
  [/fitness|kraft|gym|crossfit/, Barbell],
  [/yoga|pilates|taichi|turn|gymnast/, PersonSimpleTaiChi],
  [/golf/, Golf],
  [/reit|pferd/, Horse],
  [/ruder|kanu|kajak|segel/, Boat],
]

/** Zeichen zu einer Sportart als freiem Text; ohne passendes ein Turnschuh */
export function SportGlyph({ sport, ...props }: { sport: string } & IconProps) {
  const key = sportKey(sport)
  const team = (Object.keys(SPORT_LABEL) as Sport[]).find((s) => sportKey(SPORT_LABEL[s]) === key)
  if (team) return <SportIcon sport={team} {...props} />
  const Glyph = HINTS.find(([hint]) => hint.test(key))?.[1] ?? Sneaker
  return <Glyph {...props} />
}
