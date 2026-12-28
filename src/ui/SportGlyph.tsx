import {
  Boat,
  Golf,
  Horse,
  Medal,
  Mountains,
  PersonSimpleRun,
  PersonSimpleSki,
  PersonSimpleSnowboard,
  PersonSimpleSwim,
  PersonSimpleTaiChi,
  PingPong,
  TennisBall,
  Snowflake,
  type Icon,
  type IconProps,
} from '@phosphor-icons/react'
import { sportKey } from '../domain/contests'
import { SPORT_LABEL, type Sport } from '../domain/types'
import { SportIcon } from './SportIcon'

/** Wortteile, an denen man eine frei getippte Sportart erkennt */
const HINTS: [RegExp, Icon][] = [
  [/langlauf|^ski|skitour/, PersonSimpleSki],
  [/snowboard/, PersonSimpleSnowboard],
  [/eiskunst|eislauf|schlittschuh/, Snowflake],
  [/lauf|marathon|leichtathletik|triathlon|sprint|^ol$/, PersonSimpleRun],
  [/schwimm|tauch|wasserball/, PersonSimpleSwim],
  [/kletter|boulder|berg/, Mountains],
  [/tischtennis|pingpong/, PingPong],
  [/tennis|padel|squash|badminton/, TennisBall],
  [/turn|gymnast|karate|judo/, PersonSimpleTaiChi],
  [/golf/, Golf],
  [/reit|pferd/, Horse],
  [/ruder|kanu|kajak|segel/, Boat],
]

/** Zeichen zu einer Sportart als freiem Text; ohne passendes eine Medaille */
export function SportGlyph({ sport, ...props }: { sport: string } & IconProps) {
  const key = sportKey(sport)
  const team = (Object.keys(SPORT_LABEL) as Sport[]).find((s) => sportKey(SPORT_LABEL[s]) === key)
  if (team) return <SportIcon sport={team} {...props} />
  const Glyph = HINTS.find(([hint]) => hint.test(key))?.[1] ?? Medal
  return <Glyph {...props} />
}
