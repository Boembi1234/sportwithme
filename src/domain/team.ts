import type { RosterSpot, Sport, Team } from './types'
import type { MatchInfo, World } from './world'
import { isOver, outcome } from './reports'

/** Saison vom 1. August bis 31. Juli, als «2026/27» */
export function seasonKey(date: Date): string {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`
}

/** Spiele eines Teams, kommende aufsteigend, gespielte absteigend */
export function teamMatches(world: World, teamId: string, at: Date) {
  const all = world.matches.filter((m) => m.home.id === teamId || m.away.id === teamId)
  return {
    upcoming: all.filter((m) => !isOver(m, at)).sort((a, b) => a.start.getTime() - b.start.getTime()),
    played: all.filter((m) => isOver(m, at)).sort((a, b) => b.start.getTime() - a.start.getTime()),
  }
}

/** Bilanz der laufenden Saison: Siege, Unentschieden, Niederlagen */
export function seasonRecord(world: World, teamId: string, at: Date) {
  const season = seasonKey(at)
  const games = teamMatches(world, teamId, at).played.filter((m) => m.result && seasonKey(m.start) === season)
  const count = (o: string) => games.filter((m) => outcome(m, teamId) === o).length
  return { played: games.length, won: count('win'), drawn: count('draw'), lost: count('loss') }
}

/** Kader eines Teams: Nummer aufsteigend, Plätze ohne Nummer am Schluss */
export function rosterOf(world: World, teamId: string): RosterSpot[] {
  return world.roster
    .filter((r) => r.teamId === teamId)
    .sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name, 'de'))
}

/** «8 von 15 dabei»: Plätze mit Konto im Verhältnis zum Kader */
export function rosterProgress(world: World, teamId: string) {
  const roster = rosterOf(world, teamId)
  return { claimed: roster.filter((r) => r.userId).length, total: roster.length }
}

/** Admins: wer das Team erfasst hat oder im Kader die Rolle hat */
export function isTeamAdmin(world: World, team: Team): boolean {
  return team.createdBy === world.me.id || world.roster.some((r) => r.teamId === team.id && r.userId === world.me.id && r.role === 'admin')
}

/** Link, über den jemand ins Team kommt; mit Platz übernimmt die Person ihn */
export function teamLink(team: Team, spotId?: string): string {
  const code = team.inviteCode ?? team.id
  return `${window.location.origin}/t/${encodeURIComponent(code)}${spotId ? `?spot=${encodeURIComponent(spotId)}` : ''}`
}

export interface StandingRow {
  team: Team
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

/** Punkte je Spiel nach Sportart, wie in der Datenbank-Sicht league_standings */
function pointsFor(sport: Sport, gf: number, ga: number, note?: string): number {
  const overtime = Boolean(note)
  switch (sport) {
    case 'unihockey':
    case 'eishockey':
      return gf > ga ? (overtime ? 2 : 3) : gf < ga && overtime ? 1 : 0
    case 'fussball':
      return gf > ga ? 3 : gf === ga ? 1 : 0
    case 'handball':
      return gf > ga ? 2 : gf === ga ? 1 : 0
    case 'volleyball':
      return gf === 3 && ga <= 1 ? 3 : gf === 3 ? 2 : ga === 3 && gf === 2 ? 1 : 0
    case 'basketball':
      // Wie bei der FIBA: Sieg 2, Niederlage 1
      return gf > ga ? 2 : 1
  }
}

/** Tabelle einer Liga in der Saison aus erfassten Resultaten; leer ohne Daten */
export function leagueTable(world: World, leagueId: string, at: Date): StandingRow[] {
  const season = seasonKey(at)
  const rows = new Map<string, StandingRow>()
  const add = (info: MatchInfo, team: Team, gf: number, ga: number) => {
    const row = rows.get(team.id) ?? { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }
    row.played += 1
    if (gf > ga) row.won += 1
    else if (gf === ga) row.drawn += 1
    else row.lost += 1
    row.goalsFor += gf
    row.goalsAgainst += ga
    row.points += pointsFor(info.sport, gf, ga, info.result?.note)
    rows.set(team.id, row)
  }
  for (const info of world.matches) {
    const r = info.result
    if (!r || info.league.id !== leagueId || info.match.kind || seasonKey(info.start) !== season) continue
    add(info, info.home, r.home, r.away)
    add(info, info.away, r.away, r.home)
  }
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor,
  )
}
