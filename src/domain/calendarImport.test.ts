import { describe, expect, it } from 'vitest'
import { calendarRows, importMessage, knownTeam, planImport, refuseCalendar, type Directory, type KnownMatch } from './calendarImport'
import { readCalendarTeam } from './calendarTeam'
import { parseCalendar, streetFromLocation, venueFromLocation } from './ics'
import { canPlace, findOpenPlace, placeKey } from './place'
import type { Team, Venue } from './types'

const AT = new Date('2027-01-01T12:00:00Z')
const LINK = 'https://verband.example/egg.ics'

type Game = [uid: string, day: string, home: string, away: string, place?: string]
const calendar = (games: Game[], name = 'swiss unihockey - UHC Egg 2. Liga Men') =>
  ['BEGIN:VCALENDAR', `X-WR-CALNAME:${name}`, ...games.flatMap(([uid, day, home, away, place = 'Turnhalle Bützi, Egg']) => ['BEGIN:VEVENT', `UID:${uid}`, `DTSTART:202701${day}T180000`, `SUMMARY:${home} - ${away}`, `LOCATION:${place.replace(/,/g, '\\,')}`, 'END:VEVENT']), 'END:VCALENDAR'].join('\n')

const GAMES: Game[] = [
  ['g1', '09', 'UHC Egg', 'UHC Uster II'],
  ['g2', '16', 'SV Maur', 'UHC Egg', 'Looren, Maur'],
  ['g3', '23', 'UHC Egg', 'SV Maur'],
]
const start = (day: string) => new Date(`2027-01-${day}T17:00:00Z`)

const team = (id: string, name: string, more: Partial<Team> = {}): Team => ({ id, name, leagueId: 'l2', venueId: null, ...more })
const hall = (id: string, name: string, city: string, more: Partial<Venue> = {}): Venue => ({ id, name, city, canton: 'ZH', kind: 'halle', lat: 47.3, lng: 8.7, ...more })
const match = (id: string, day: string, homeTeamId: string, awayTeamId: string, more: Partial<KnownMatch> = {}): KnownMatch => ({ id, start: start(day), homeTeamId, awayTeamId, venueId: 'buetzi', ...more })
const book = (more: Partial<Directory> = {}): Directory => ({
  leagues: [{ id: 'l2', sport: 'unihockey', name: '2. Liga Männer' }],
  teams: [],
  venues: [hall('buetzi', 'Turnhalle Bützi', 'Egg')],
  matches: [],
  ...more,
})

function plan(games: Game[], dir: Directory, teamId?: string, options = {}) {
  const text = calendar(games)
  const events = parseCalendar(text)
  const info = readCalendarTeam(text, events)!
  const rows = calendarRows(events, info.teamName, dir, options)
  return planImport({ rows, team: dir.teams.find((t) => t.id === teamId), info, sport: 'unihockey', link: LINK, at: AT, ...options }, dir)
}

describe('Spielplan aus dem Kalender', () => {
  it('legt Team, Hallen und Spiele an', () => {
    const p = plan(GAMES, book())
    expect(p.create).toMatchObject({ name: 'UHC Egg', sport: 'unihockey', league: '2. Liga Männer', venue: 'buetzi' })
    expect(p.venues.map((v) => [v.name, v.approx])).toEqual([['Looren', true]])
    expect(p.games.map((g) => [g.home, g.opponentName, g.venue])).toEqual([
      [true, 'UHC Uster II', 'buetzi'],
      [false, 'SV Maur', 'neu:0'],
      [true, 'SV Maur', 'buetzi'],
    ])
    // 18 Uhr in der Schweiz, egal wo der Server steht
    expect(p.games[0].start).toBe('2027-01-09T17:00:00.000Z')
  })

  it('führt bekannte Spiele nach und findet Gegner mit Zusatz', () => {
    const dir = book({ teams: [team('egg', 'UHC Egg'), team('uster', 'UHC Uster', { label: 'II' })], matches: [match('m1', '08', 'egg', 'uster', { externalId: 'g1' })] })
    const [first, second] = plan(GAMES, dir, 'egg').games
    expect(first).toMatchObject({ match: 'm1', opponent: 'uster', start: '2027-01-09T17:00:00.000Z' })
    expect(second.match).toBeUndefined()
  })

  it('übernimmt ein von Hand erfasstes Spiel zur selben Zeit, lässt aber das aus dem Kalender des Gegners', () => {
    const teams = [team('egg', 'UHC Egg'), team('uster', 'UHC Uster II')]
    expect(plan(GAMES, book({ teams, matches: [match('hand', '09', 'egg', 'uster')] }), 'egg').games[0]).toMatchObject({ uid: 'g1', match: 'hand' })
    const p = plan(GAMES, book({ teams, matches: [match('fremd', '09', 'egg', 'uster', { externalId: 'anders' })] }), 'egg')
    expect(p.games.map((g) => g.uid)).toEqual(['g2', 'g3'])
  })

  it('erkennt ein verschobenes Spiel mit fremder Kennung an der Paarung', () => {
    const teams = [team('egg', 'UHC Egg'), team('uster', 'UHC Uster II')]
    const dir = book({ teams, matches: [match('fremd', '08', 'egg', 'uster', { externalId: 'anders' })] })
    expect(plan(GAMES, dir, 'egg').games[0].match).toBe('fremd')
    // Zwei Heimspiele gegen denselben Gegner: nicht eindeutig, also ein neues Spiel
    const twice: Game[] = [...GAMES, ['g4', '30', 'UHC Egg', 'UHC Uster II']]
    expect(plan(twice, dir, 'egg').games.every((g) => !g.match)).toBe(true)
  })

  it('ersetzt den Platzhalter, aber nicht ein Team mit eigenem Kalender', () => {
    const at = { matches: [match('m1', '09', 'platz', 'uster', { externalId: 'g1' })] }
    const placeholder = book({ teams: [team('egg', 'UHC Egg Herren'), team('platz', 'UHC Egg', { opponent: true })], ...at })
    expect(plan(GAMES, placeholder, 'egg').games[0]).toMatchObject({ match: 'm1', takeSide: true })
    const real = book({ teams: [team('egg', 'UHC Egg Herren'), team('platz', 'UHC Egg', { calendarUrl: 'x' })], ...at })
    expect(plan(GAMES, real, 'egg').games.map((g) => g.uid)).toEqual(['g2', 'g3'])
  })

  it('behält die von Hand gewählte Halle, solange der Ortstext gleich bleibt', () => {
    const venues = [hall('buetzi', 'Turnhalle Bützi', 'Egg'), hall('wahl', 'Kirchwies', 'Egg')]
    const known = (placeText: string) => book({ teams: [team('egg', 'UHC Egg')], venues, matches: [match('m1', '09', 'egg', 'uster', { externalId: 'g1', venueId: 'wahl', placeText })] })
    expect(plan(GAMES, known('Turnhalle Bützi, Egg'), 'egg').games[0].venue).toBe('wahl')
    expect(plan(GAMES, known('Kirchwies, Egg'), 'egg').games[0].venue).toBe('buetzi')
  })

  it('nimmt Termine ohne Ort als «Ort offen» mit', () => {
    const p = plan([['g1', '09', 'UHC Egg', 'SV Maur', ''], ...GAMES.slice(1)], book({ teams: [team('egg', 'UHC Egg')] }), 'egg')
    expect(p.venues[0]).toMatchObject({ name: 'Ort offen', city: '', approx: true })
    expect(p.games).toHaveLength(3)
  })

  it('setzt bekannte Orte mit gefundenem Standort auf die Karte', () => {
    const venues = [hall('buetzi', 'Turnhalle Bützi', 'Egg'), hall('looren', 'Looren', 'Maur', { approx: true })]
    const p = plan(GAMES, book({ teams: [team('egg', 'UHC Egg')], venues }), 'egg', { spots: { 'Looren, Maur': { lat: 47.33, lng: 8.67, canton: 'ZH' } } })
    expect(p.place).toEqual([{ id: 'looren', lat: 47.33, lng: 8.67, canton: 'ZH' }])
    expect(p.venues).toEqual([])
  })

  it('formuliert die Rückmeldung', () => {
    expect(importMessage({ added: 2, moved: 1, halls: 0 })).toBe('2 Spiele importiert, 1 verschobenes nachgeführt.')
    expect(importMessage({ added: 0, moved: 3, halls: 0 })).toBe('3 verschobene Spiele nachgeführt.')
    expect(importMessage({ added: 0, moved: 0, halls: 0 })).toBe('Nichts Neues im Kalender.')
  })
})

describe('Kalender ersetzen', () => {
  const check = (target: Team, link: string, dir: Directory) => {
    const text = calendar(GAMES)
    const events = parseCalendar(text)
    const info = readCalendarTeam(text, events)
    return refuseCalendar(target, info, calendarRows(events, target.name, dir), dir, link)
  }
  it('geht nur mit einem Kalender desselben Teams', () => {
    const egg = team('egg', 'UHC Egg', { calendarUrl: 'https://verband.example/alt.ics' })
    const maur = team('maur', 'SV Maur', { calendarUrl: 'https://verband.example/maur.ics' })
    expect(check(egg, LINK, book({ teams: [egg, maur] }))).toBeNull()
    expect(check(maur, LINK, book({ teams: [egg, maur] }))).toMatch(/gehört zu UHC Egg, nicht zu SV Maur/)
    // Umbenannt, aber der Kalender hiess schon so
    const renamed = team('x', 'Die Egger', { calendarUrl: 'alt', calendarName: 'UHC Egg' })
    expect(check(renamed, LINK, book({ teams: [renamed] }))).toBeNull()
  })
  it('merkt, wenn hinter demselben Link ein anderes Team steht', () => {
    const maur = team('maur', 'SV Maur', { calendarUrl: LINK, calendarName: 'SV Maur' })
    expect(check(maur, LINK, book({ teams: [maur] }))).toMatch(/jetzt der Kalender von UHC Egg/)
    expect(check({ ...maur, name: 'UHC Egg' }, LINK, book({ teams: [maur] }))).toBeNull()
  })
  it('nimmt bei verbundenem Kalender keine Datei an', () => {
    const egg = team('egg', 'UHC Egg', { calendarUrl: LINK })
    expect(check(egg, '', book({ teams: [egg] }))).toMatch(/aus dem verbundenen Kalender/)
    expect(check(team('neu', 'Meine Truppe'), '', book())).toBeNull()
  })
  it('weist auf das Team hin, dem der Kalender schon gehört', () => {
    const egg = team('egg', 'UHC Egg', { calendarUrl: LINK })
    const other = team('neu', 'Meine Truppe')
    const dir = book({ teams: [egg, other] })
    expect(check(other, LINK, dir)).toMatch(/gehören schon zu UHC Egg/)
    const text = calendar(GAMES)
    const events = parseCalendar(text)
    expect(knownTeam(readCalendarTeam(text, events)!, 'unihockey', calendarRows(events, 'UHC Egg', dir), dir, LINK)?.id).toBe('egg')
  })
})

describe('Orte', () => {
  it('vergleicht Name und Ortschaft', () => {
    expect(placeKey('Site sportif St-Léonard', 'Fribourg')).toBe(placeKey('Site Sportif St. Léonard', 'Fribourg'))
    const venues = [hall('a', 'Salle sportive', 'Boncourt', { approx: true }), hall('b', 'Salle sportive', 'Bulle', { approx: true })]
    expect(findOpenPlace(venues, 'Salle sportive', 'Bulle')?.id).toBe('b')
    expect(findOpenPlace(venues, 'Salle sportive', 'Genf')).toBeUndefined()
  })
  it('setzt nur auf die Karte, was einen Ort meint', () => {
    expect(canPlace(hall('a', 'Turnhalle', 'Egg', { approx: true }))).toBe(true)
    expect(canPlace(hall('a', 'Turnhalle', '', { approx: true }))).toBe(false)
    expect(canPlace(hall('a', 'Ort offen', '', { approx: true }))).toBe(false)
    expect(canPlace(hall('a', 'Turnhalle Bützi', 'Egg'))).toBe(false)
  })
  it('liest Strasse und Ortschaft aus dem Ortstext', () => {
    expect(streetFromLocation('Turnhalle, Sportweg 5, 8610 Uster')).toBe('Sportweg 5')
    expect(streetFromLocation('Turnhalle, Uster')).toBeUndefined()
    expect(venueFromLocation('Turnhalle, Sportweg 5, 8610 Uster, Schweiz')).toEqual({ name: 'Turnhalle', city: 'Uster' })
    expect(venueFromLocation('Forum Sumiswald AG')).toEqual({ name: 'Forum Sumiswald AG', city: 'Sumiswald' })
  })
})
