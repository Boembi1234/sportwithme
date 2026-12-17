import type { MatchInfo } from "../domain/world";
import { leagueName, SPORT_LABEL, type League } from "../domain/types";

/** «Unihockey, Herren L-UPL»: Sportart vorne, ausser die Liga nennt sie schon; ohne Liga nur die Sportart */
export function leagueText(league: Pick<League, "sport" | "name">): string {
  const sport = SPORT_LABEL[league.sport];
  const name = leagueName(league);
  if (!name) return sport;
  return name.toLowerCase().includes(sport.toLowerCase()) ? name : `${sport}, ${name}`;
}

export function leagueLabel(info: MatchInfo): string {
  return leagueText(info.league);
}
