import type { MatchInfo } from "../domain/world";
import { SPORT_LABEL } from "../domain/types";

/** «Unihockey, Herren L-UPL»: Sportart vorne, ausser die Liga nennt sie schon */
export function leagueLabel(info: MatchInfo): string {
  const sport = SPORT_LABEL[info.sport];
  return info.league.name.toLowerCase().includes(sport.toLowerCase())
    ? info.league.name
    : `${sport}, ${info.league.name}`;
}
