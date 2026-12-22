import { findSpot } from '../../../src/data/hallLookup'
import { calendarRows, knownTeam, planImport, refuseCalendar, type Directory, type KnownMatch, type RowOptions, type Spot } from '../../../src/domain/calendarImport'
import { calendarFetchPath, CalendarError, isEmptyCalendar, loadCalendar, normalizeCalendarLink } from '../../../src/domain/calendarLink'
import { readCalendarTeam } from '../../../src/domain/calendarTeam'
import { cantonAt, loadCantonShapes } from '../../../src/domain/geo'
import { parseCalendar, type CalendarEvent } from '../../../src/domain/ics'
import type { League, Sport, Team, Venue } from '../../../src/domain/types'

/**
 * Holt Kalender ab und schreibt daraus den Spielplan. Nur dieser Weg darf bei
 * Teams mit verbundenem Kalender Termine anlegen und verschieben.
 *
 * - `import`: Kalender verbinden (Link) oder Datei übernehmen; braucht ein Konto
 * - `sync`: eigene Teams abgleichen, wenn es fällig ist, mit `now` sofort
 * - `tick`: alles Fällige abgleichen; ruft der Zeitplan der Datenbank auf
 */
export interface Env {
  /** Adresse des Supabase-Projekts */
  url: string
  /** Schlüssel mit vollem Zugriff; bleibt auf dem Server */
  key: string
  /** Eigene Seite, über die Kalender der Verbände laufen (netlify.toml) */
  site: string
  /** Arbeit nach der Antwort fertig machen */
  later(work: Promise<unknown>): void
}

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

/** Eine Saison hat höchstens gut hundert Spiele */
const MAX_EVENTS = 300
const MAX_TEXT = 1_000_000

const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

function database({ url, key }: Env) {
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const call = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${url}/rest/v1/${path}`, { ...init, headers })
    const text = await response.text()
    if (!response.ok) throw new Error(`${path.split('?')[0]}: ${response.status} ${text.slice(0, 300)}`)
    return text ? JSON.parse(text) : null
  }
  return {
    rpc: (name: string, args: Row) => call(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }),
    /** Alle Zeilen; die Schnittstelle liefert höchstens 1000 auf einmal */
    async all(path: string): Promise<Row[]> {
      const rows: Row[] = []
      for (;;) {
        const page = (await call(`${path}&order=id&limit=1000&offset=${rows.length}`)) as Row[]
        rows.push(...page)
        if (page.length < 1000) return rows
      }
    },
  }
}
type Database = ReturnType<typeof database>

const list = (values: string[]) => encodeURIComponent(`(${values.map((v) => `"${v.replace(/["\\]/g, '\\$&')}"`).join(',')})`)
function chunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size))
}

/** Lädt nur, was für diesen Kalender zählt: Ligen und Teams der Sportart, Hallen, passende Spiele */
async function directory(db: Database, sport: Sport, events: CalendarEvent[], teamId?: string): Promise<Directory> {
  const uids = [...new Set(events.flatMap((e) => (e.uid ? [e.uid] : [])))]
  const times = [...new Set(events.map((e) => e.start.toISOString()))]
  const columns = 'select=id,external_id,start_at,venue_id,home_team_id,away_team_id,place_text'
  const [leagues, venues, ...found] = await Promise.all([
    db.all(`leagues?select=id,sport,name&sport=eq.${sport}`),
    db.all('venues?select=id,name,city,canton,kind,lat,lng,approx'),
    ...chunks(uids, 40).map((ids) => db.all(`matches?${columns}&external_id=in.${list(ids)}`)),
    ...chunks(times, 40).map((at) => db.all(`matches?${columns}&start_at=in.${list(at)}`)),
    ...(teamId ? [db.all(`matches?${columns}&or=(home_team_id.eq.${encodeURIComponent(teamId)},away_team_id.eq.${encodeURIComponent(teamId)})`)] : []),
  ])
  const teams = (
    await Promise.all(
      chunks(leagues.map((l) => l.id as string), 40).map((ids) =>
        db.all(`teams?select=id,name,label,league_id,venue_id,calendar_url,calendar_name,opponent,guest&league_id=in.${list(ids)}`),
      ),
    )
  ).flat()
  const matches = new Map<string, KnownMatch>()
  for (const m of found.flat())
    matches.set(m.id, {
      id: m.id,
      externalId: m.external_id ?? undefined,
      start: new Date(m.start_at),
      venueId: m.venue_id,
      homeTeamId: m.home_team_id,
      awayTeamId: m.away_team_id,
      placeText: m.place_text ?? undefined,
    })
  return {
    leagues: leagues as League[],
    venues: venues.map(({ approx, ...v }) => ({ ...v, ...(approx ? { approx: true } : {}) })) as Venue[],
    teams: teams.map(
      (t): Team => ({
        id: t.id,
        name: t.name,
        label: t.label ?? undefined,
        leagueId: t.league_id,
        venueId: t.venue_id,
        calendarUrl: t.calendar_url ?? undefined,
        calendarName: t.calendar_name ?? undefined,
        opponent: t.opponent || undefined,
        guest: t.guest || undefined,
      }),
    ),
    matches: [...matches.values()],
  }
}

async function sportOf(db: Database, teamId: string): Promise<Sport> {
  const [team] = await db.all(`teams?select=id,leagues(sport)&id=eq.${encodeURIComponent(teamId)}`)
  if (!team) throw new CalendarError('Dieses Team gibt es nicht mehr.')
  return team.leagues.sport
}

interface Job {
  text: string
  link: string
  teamId?: string
  sport: Sport
  assigned?: Record<string, string>
  /** Wer verbindet; fehlt beim Abgleich von selbst */
  actor?: string
}

async function run(db: Database, { text, link, teamId, sport, assigned, actor }: Job) {
  const events = parseCalendar(text)
  if (events.length > MAX_EVENTS) throw new CalendarError('Dieser Kalender hat zu viele Termine für ein einzelnes Team.')
  const info = readCalendarTeam(text, events)
  const dir = await directory(db, sport, events, teamId)
  let team = teamId ? dir.teams.find((t) => t.id === teamId) : undefined
  if (teamId && !team) throw new CalendarError('Dieses Team gibt es nicht mehr.')

  const shapes = events.some((e) => e.geo) ? await loadCantonShapes() : []
  const options: RowOptions = { assigned, cantonOf: (lat, lng) => cantonAt(lat, lng, shapes) }
  const read = (name: string, spots: Record<string, Spot | null> = {}) =>
    calendarRows(events, name, dir, { ...options, spots, base: dir.venues.find((v) => v.id === team?.venueId) })
  let rows = read(info?.teamName ?? team?.name ?? '')

  if (!team) {
    if (!info) throw new CalendarError('In diesem Kalender ist kein Team zu erkennen.')
    team = knownTeam(info, sport, rows, dir, link)
    if (team) {
      // Alle Spiele des gefundenen Teams dazuladen, damit keines doppelt entsteht
      const more = await directory(db, sport, events, team.id)
      dir.matches = more.matches
    }
  }
  if (team) {
    const refused = refuseCalendar(team, info, rows, dir, link)
    if (refused) throw new CalendarError(refused)
  }

  // Hallen ohne Koordinaten suchen: beim Verbinden alle, beim Abgleich nur neue
  const open = new Set(rows.filter((r) => r.location && !r.geo && !assigned?.[r.location] && (r.venue ? actor && r.venue.approx : true)).map((r) => r.location))
  const spots = Object.fromEntries(await Promise.all([...open].map(async (location) => [location, await findSpot(location)] as const)))
  rows = read(info?.teamName ?? team?.name ?? '', spots)
  const plan = planImport({ rows, team, info, sport, link, spots, at: new Date() }, dir)
  return (await db.rpc('calendar_apply', { plan, actor: actor ?? null })) as { teamId: string; added: number; moved: number; halls: number }
}

/** Fällige Kalender abgleichen, einen nach dem anderen: Die Server der Verbände sind für alle da */
async function syncDue(db: Database, env: Env, args: Row) {
  const due = (await db.rpc('calendar_claim', args)) as { id: string; calendar_url: string }[]
  const result = { teams: due.length, added: 0, moved: 0, failed: 0 }
  for (const { id, calendar_url: link } of due) {
    try {
      const text = await loadCalendar(link, env.site)
      const done = await run(db, { text, link, teamId: id, sport: await sportOf(db, id) })
      result.added += done.added
      result.moved += done.moved
    } catch (error) {
      result.failed += 1
      console.error('Abgleich', id, (error as Error).message)
      await db.rpc('calendar_failed', { team: id, reason: error instanceof CalendarError ? error.message : 'Fehler beim Abgleich' }).catch(() => undefined)
    }
  }
  return result
}

async function userOf(request: Request, env: Env): Promise<string | null> {
  const token = request.headers.get('authorization') ?? ''
  if (!token) return null
  const response = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: token } })
  return response.ok ? (((await response.json()) as { id?: string }).id ?? null) : null
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max

export async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (request.method !== 'POST') return reply({ error: 'Nur POST' }, 405)
  const db = database(env)
  try {
    const body = (await request.json().catch(() => ({}))) as Row
    if (body.action === 'tick') {
      env.later(syncDue(db, env, {}))
      return reply({ ok: true }, 202)
    }

    const me = await userOf(request, env)
    if (!me) return reply({ error: 'Nicht angemeldet' }, 401)

    if (body.action === 'sync') {
      const mine = new Set((await db.all(`team_members?select=id,team_id&user_id=eq.${me}`)).map((m) => m.team_id as string))
      const teams = (Array.isArray(body.teams) ? body.teams : []).filter((id): id is string => mine.has(id))
      if (!teams.length) return reply({ teams: 0, added: 0, moved: 0, failed: 0 })
      return reply(await syncDue(db, env, { only_teams: teams, at_most: 5, ...(body.now ? { older: '1 minute' } : {}) }))
    }

    if (body.action === 'import') {
      const teamId = isText(body.teamId, 80) ? body.teamId : undefined
      const link = isText(body.link, 500) ? normalizeCalendarLink(body.link) : ''
      if (link && !calendarFetchPath(link)) throw new CalendarError('Diesen Kalender-Anbieter kennt Sportwithme noch nicht.')
      const text = link ? await loadCalendar(link, env.site) : isText(body.text, MAX_TEXT) ? body.text : ''
      if (isEmptyCalendar(text)) throw new CalendarError('In diesem Kalender stehen keine Spiele.')
      const assigned = body.assigned && typeof body.assigned === 'object' ? (body.assigned as Record<string, string>) : undefined
      const sport = teamId ? await sportOf(db, teamId) : (body.sport as Sport)
      if (!teamId && !/^[a-z]{3,20}$/.test(String(sport))) throw new CalendarError('Die Sportart fehlt.')
      return reply(await run(db, { text, link, teamId, sport, assigned, actor: me }))
    }
    return reply({ error: 'Unbekannte Aktion' }, 400)
  } catch (error) {
    // Gründe, die weiterhelfen, zeigt die App; alles andere steht im Protokoll
    if (error instanceof CalendarError) return reply({ error: error.message })
    console.error((error as Error).message)
    return reply({ error: FAILED })
  }
}
