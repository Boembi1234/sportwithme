import { ArrowLeft, CaretRight, MagnifyingGlass, Plus } from '@phosphor-icons/react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CANTON_NAME } from '../domain/cantons'
import { now } from '../domain/clock'
import { addDays, formatDateShort, formatTime } from '../domain/dates'
import { calendarFetchPath, fetchCalendar, LINK_SPORTS, normalizeCalendarLink } from '../domain/calendarLink'
import { cantonAt, loadCantonShapes, type CantonShape } from '../domain/geo'
import { calendarOwner } from '../domain/calendarOwner'
import { homeLocation, readCalendarTeam } from '../domain/calendarTeam'
import { findVenue, normalize, parseCalendar, readFixture, streetFromLocation, venueFromLocation } from '../domain/ics'
import { lookupHall } from '../data/hallLookup'
import { findOpenPlace, located, placeKey, placeLabel } from '../domain/place'
import { teamMatches } from '../domain/team'
import { findTeam } from '../domain/teamMatch'
import { leagueName, SPORT_LABEL, type Sport, type Team, type Venue } from '../domain/types'
import type { World } from '../domain/world'
// Die Kartenauswahl braucht MapLibre; das lädt erst bei Bedarf
const MapPicker = lazy(() => import('../map/MapPicker').then((m) => ({ default: m.MapPicker })))
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field, FIELD } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { showToast } from '../ui/Feedback'
import { SportIcon } from '../ui/SportIcon'
import { Art, SportArt } from '../ui/Art'
import { ALL_SPORTS, SportTiles } from '../ui/SportTiles'
import { CalendarGuide } from '../ui/CalendarGuide'
import { CALENDAR_GUIDE } from '../domain/calendarGuide'

type Step =
  | { k: 'sport' }
  | { k: 'clubs'; sport: Sport }
  | { k: 'club'; name: string; sport: Sport }
  | { k: 'link'; sport: Sport }
  | { k: 'newTeam' }
  | { k: 'import'; teamId: string }
  | { k: 'fixture'; teamId: string }
  | { k: 'venue' }
  | { k: 'newVenue' }

export function teamTitle(team: Team) {
  return team.label ? `${team.name} ${team.label}` : team.name
}

function matches(query: string, text: string) {
  const haystack = normalize(text)
  return normalize(query).split(' ').every((word) => haystack.includes(word))
}

/** Zeile einer Liste: Titel, Meta, rechts Pfeil oder eigener Inhalt */
function Row({ title, meta, lead, trail, onClick }: { title: string; meta?: string; lead?: ReactNode; trail?: ReactNode; onClick?(): void }) {
  const content = (
    <>
      {lead}
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block truncate">{title}</span>
        {meta && <span className="t-meta block truncate text-ink-2">{meta}</span>}
      </span>
      {trail ?? (onClick && <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />)}
    </>
  )
  const style = 'flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left'
  return onClick ? (
    <button type="button" onClick={onClick} className={`${style} active:bg-surface`}>
      {content}
    </button>
  ) : (
    <div className={style}>{content}</div>
  )
}

/** Beispielkalender, damit sich der Import ohne echte Datei ausprobieren lässt */
function sampleCalendar(world: World, team: Team): string {
  const home = world.venues.find((v) => v.id === team.venueId)
  const away = world.venues.filter((v) => v.id !== team.venueId).slice(3, 6)
  const opponents = world.teams.filter((t) => t.leagueId === team.leagueId && t.id !== team.id).map((t) => t.name)
  const names = [...opponents, 'Glattal Falcons', 'Zürich Oberland Pumas', 'Limmattal Lions', 'Rapid Wetzikon', 'Uster United'].slice(0, 5)
  const first = addDays(now(), ((6 - now().getDay() + 7) % 7) + 7)
  const pad = (n: number) => String(n).padStart(2, '0')
  const events = names.map((name, i) => {
    const day = addDays(first, i * 7)
    const isHome = i % 2 === 0
    const place = isHome
      ? home
        ? `${home.name}, ${home.city}`
        : 'Turnhalle Breiti, Mönchaltorf'
      : i === 3
        ? 'Turnhalle Breiti, Mönchaltorf'
        : `${away[(i - 1) / 2].name}, ${away[(i - 1) / 2].city}`
    return [
      'BEGIN:VEVENT',
      `DTSTART;TZID=Europe/Zurich:${day.getFullYear()}${pad(day.getMonth() + 1)}${pad(day.getDate())}T${i % 2 ? '1930' : '1700'}00`,
      `SUMMARY:${isHome ? `${team.name} - ${name}` : `${name} - ${team.name}`}`,
      `LOCATION:${place.replace(/,/g, '\\,')}`,
      'END:VEVENT',
    ].join('\n')
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events, 'END:VCALENDAR'].join('\n')
}

const EMPTY_TEAM = { name: '', label: '', sport: 'unihockey' as Sport, league: '', venueId: null as string | null }
const EMPTY_FIXTURE = { opponent: '', home: true, date: '', time: '', venueId: null as string | null }
const EMPTY_VENUE = { name: '', city: '', canton: 'ZH', kind: 'halle' as Venue['kind'], lat: 0, lng: 0 }

interface Spot {
  lat: number
  lng: number
  canton: string
}

/** Standort zu einem Ortstext, nur wenn er eindeutig ist; ohne Netz oder Treffer `null` */
async function findSpot(location: string): Promise<Spot | null> {
  try {
    const { sure } = await lookupHall({ ...venueFromLocation(location), street: streetFromLocation(location) })
    const canton = sure && (sure.canton ?? cantonAt(sure.lat, sure.lng, await loadCantonShapes()))
    return sure && canton ? { lat: sure.lat, lng: sure.lng, canton } : null
  } catch {
    return null
  }
}

function Flow({ start, initialName, onboarding, onClose }: { start: Step; initialName?: string; onboarding?: boolean; onClose(): void }) {
  const { world, createTeam, createVenue, placeVenue, setMyTeam, addFixtures, setTeamCalendar } = useAppData()
  const { openTeam } = useUi()
  const [steps, setSteps] = useState<Step[]>([start])
  const step = steps[steps.length - 1]
  const go = (next: Step) => setSteps((prev) => [...prev, next])
  const back = () => setSteps((prev) => prev.slice(0, -1))
  /** Fertig: das Sheet schliesst, die Teamseite zeigt das Ergebnis; im Einstieg geht es dort weiter */
  const finish = (teamId: string, message: string) => {
    onClose()
    if (!onboarding) openTeam(teamId)
    showToast(message)
  }
  const [joining, setJoining] = useState('')
  /** Bestehendem Team beitreten; ohne Spielplan gleich weiter zum Kalender */
  async function joinTeam(team: Team) {
    setJoining(team.id)
    setNotice('')
    try {
      if (!world.me.teamIds.includes(team.id)) await setMyTeam(team.id, true)
      if (team.calendarUrl) finish(team.id, 'Du bist im Team. Der Spielplan ist schon da.')
      else {
        setLink('')
        setCalendar('')
        go({ k: 'import', teamId: team.id })
      }
    } catch {
      setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setJoining('')
  }

  const [query, setQuery] = useState('')
  const [teamForm, setTeamForm] = useState({ ...EMPTY_TEAM, name: initialName ?? '' })
  const [fixture, setFixture] = useState(EMPTY_FIXTURE)
  const [venueForm, setVenueForm] = useState(EMPTY_VENUE)
  const [venueQuery, setVenueQuery] = useState('')
  const [calendar, setCalendar] = useState('')
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(false)
  // Kantonsflächen erst laden, wenn ein Kalender Koordinaten mitbringt
  const [shapes, setShapes] = useState<CantonShape[] | null>(null)
  useEffect(() => {
    if (!shapes && calendar.includes('GEO:')) void loadCantonShapes().then(setShapes)
  }, [calendar, shapes])
  // Direkt in den Spielplan eingestiegen: mit hinterlegtem Abo gleich die aktuelle Fassung holen
  useEffect(() => {
    if (start.k !== 'import') return
    const url = world.teams.find((t) => t.id === start.teamId)?.calendarUrl
    if (!url) return
    let live = true
    setLink(url)
    setLoading(true)
    fetchCalendar(url)
      .then((text) => live && setCalendar(text))
      .catch((error: Error) => live && setNotice(error.message))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
    // Nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  /** Zuordnung Ortstext aus dem Kalender zu Halle */
  const [assigned, setAssigned] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  // Wohin die gewählte Halle gehört, wenn die Hallensuche offen ist
  const pick = useRef<(venue: Venue) => void>(() => undefined)
  const file = useRef<HTMLInputElement>(null)

  const venueById = useMemo(() => new Map(world.venues.map((v) => [v.id, v])), [world])
  const halls = useMemo(() => located(world.venues), [world])
  const leagueById = useMemo(() => new Map(world.leagues.map((l) => [l.id, l])), [world])
  const teamMeta = (team: Team) => {
    const league = leagueById.get(team.leagueId)!
    return [team.label, SPORT_LABEL[league.sport], leagueName(league)].filter(Boolean).join(', ')
  }

  // Kalender ohne Koordinaten: die Hallen bei swisstopo suchen, sobald er da ist
  const [spots, setSpots] = useState<Record<string, Spot | null>>({})
  useEffect(() => {
    if (!calendar) return
    let live = true
    const places = new Set(parseCalendar(calendar).filter((e) => !e.geo && e.location && !findVenue(e.location, halls)).map((e) => e.location))
    for (const location of places) void findSpot(location).then((spot) => live && spot && setSpots((prev) => ({ ...prev, [location]: spot })))
    return () => {
      live = false
    }
  }, [calendar, halls])

  const clubs = useMemo(() => {
    const byName = new Map<string, { name: string; sport: Sport; teams: Team[] }>()
    for (const team of world.teams) {
      // Gegner aus importierten Spielplänen haben nur wenige Spiele: erst zeigen, wenn jemand das Team selbst hinzufügt
      if (team.opponent && !team.calendarUrl) continue
      const sport = leagueById.get(team.leagueId)!.sport
      const key = `${sport}:${normalize(team.name)}`
      const club = byName.get(key) ?? { name: team.name, sport, teams: [] as Team[] }
      club.teams.push(team)
      byName.set(key, club)
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  }, [world, leagueById])

  /** Termine aus dem Kalender mit Halle, Vorschlag für neue Halle und Status */
  function importRows(teamName: string) {
    // Für Orte ohne Standort: Kanton und Nähe vom eigenen Team übernehmen
    const homeBase = world.venues.find((v) => v.id === world.myTeams[0]?.venueId)
    const known = new Map(world.matches.flatMap((m) => (m.match.externalId ? [[m.match.externalId, m] as const] : [])))
    const events = parseCalendar(calendar).map((event) => {
      const chosen = assigned[event.location] ? venueById.get(assigned[event.location]) : null
      const found = chosen ?? findVenue(event.location, halls, event.geo)
      // Ohne Koordinaten (Eishockey, Handball): denselben Ort ohne Standort wiederverwenden
      const text = venueFromLocation(event.location)
      const venue = found ?? (!event.geo && event.location ? findOpenPlace(world.venues, text.name, text.city) : undefined)
      const spot = event.geo ? null : spots[event.location]
      // Unbekannte Halle mit Koordinaten: wird beim Import angelegt
      const canton = !venue && event.geo && shapes ? cantonAt(event.geo.lat, event.geo.lng, shapes) : null
      const proposal =
        !venue && event.geo && canton
          ? { ...text, canton, ...event.geo, approx: false }
          : !venue && spot && event.location
            ? { ...text, ...spot, approx: false }
          : // Ohne Koordinaten: Ort nur als Text, nicht auf der Karte, aber das Spiel kommt mit
            !venue && !event.geo && event.location
            ? { ...text, canton: homeBase?.canton ?? 'ZH', lat: homeBase?.lat ?? 47.37, lng: homeBase?.lng ?? 8.54, approx: true }
            : null
      const existing = event.uid ? known.get(event.uid) : undefined
      const state = !existing
        ? 'new'
        : existing.start.getTime() !== event.start.getTime() || (venue && venue.id !== existing.venue.id)
          ? 'moved'
          : 'known'
      return { ...event, ...readFixture(event.summary, teamName), venue: venue ?? null, proposal, state }
    })
    return events
  }

  type ImportRow = ReturnType<typeof importRows>[number]

  /**
   * Team, dem die Termine eines Kalenders schon gehören: derselbe Link oder
   * dieselben Spiele. So legt niemand dasselbe Team ein zweites Mal an.
   */
  function ownerOf(rows: ImportRow[], calendarLink: string) {
    const found = calendarOwner(
      rows.map((e) => ({ uid: e.uid, start: e.start, venueId: e.venue?.id })),
      world.matches.map((m) => ({ externalId: m.match.externalId, start: m.start, venueId: m.venue.id, homeTeamId: m.home.id, awayTeamId: m.away.id })),
      world.teams,
      calendarFetchPath(calendarLink) ? normalizeCalendarLink(calendarLink) : '',
    )
    const team = found ? world.teams.find((t) => t.id === found.teamId) : undefined
    return team && found ? { team, shared: found.shared, by: found.by } : null
  }

  /** Fehlende Hallen anlegen, je Ort nur einmal */
  async function createMissingVenues(rows: ImportRow[]) {
    const created = new Map<string, string>()
    // «St-Léonard» und «St. Léonard» sind derselbe Ort
    const byName = new Map<string, string>()
    const placed = new Set<string>()
    for (const event of rows) {
      if (event.venue) {
        // Schon als Text bekannt: Mit klarem Treffer kommt die Halle jetzt auf die Karte
        if (!event.venue.approx || placed.has(event.venue.id)) continue
        placed.add(event.venue.id)
        const spot = await findSpot(event.location)
        // Ohne Standort geht der Import trotzdem weiter
        if (spot) await placeVenue(event.venue.id, spot).catch(() => undefined)
        continue
      }
      if (!event.proposal || created.has(event.location)) continue
      const same = byName.get(placeKey(event.proposal.name, event.proposal.city))
      if (same) {
        created.set(event.location, same)
        continue
      }
      const spot = event.proposal.approx ? await findSpot(event.location) : null
      const p = spot ? { ...event.proposal, ...spot, approx: false } : event.proposal
      const venue = await createVenue({ name: p.name, city: p.city, canton: p.canton, kind: 'halle', lat: p.lat, lng: p.lng, approx: p.approx || undefined })
      created.set(event.location, venue.id)
      byName.set(placeKey(p.name, p.city), venue.id)
    }
    return created
  }

  /** Spiele übernehmen und Rückmeldung als Satz liefern */
  async function importFixtures(teamId: string, rows: ImportRow[], created: Map<string, string>, calendarLink: string) {
    const result = await addFixtures(
      teamId,
      rows.map((e) => ({
        opponent: e.opponent,
        home: e.home,
        start: e.start.toISOString(),
        venueId: e.venue?.id ?? created.get(e.location)!,
        externalId: e.uid,
      })),
    )
    if (calendarLink.trim() && calendarFetchPath(calendarLink)) await setTeamCalendar(teamId, normalizeCalendarLink(calendarLink))
    const newHalls = new Set(created.values()).size
    const parts = [
      result.added === 1 ? '1 Spiel importiert' : result.added ? `${result.added} Spiele importiert` : '',
      result.moved ? (result.moved === 1 ? '1 verschobenes nachgeführt' : `${result.moved} verschobene nachgeführt`) : '',
      newHalls ? (newHalls === 1 ? '1 Halle angelegt' : `${newHalls} Hallen angelegt`) : '',
    ].filter(Boolean)
    return parts.length ? `${parts.join(', ')}.` : 'Nichts Neues im Kalender.'
  }

  function chooseVenue(onPick: (venue: Venue) => void) {
    pick.current = onPick
    setVenueQuery('')
    go({ k: 'venue' })
  }

  function venueButton(label: string, venueId: string | null, onPick: (venue: Venue) => void) {
    const venue = venueId ? venueById.get(venueId) : null
    return (
      <div className="mt-4">
        <span className="t-meta text-ink-2">{label}</span>
        <button type="button" onClick={() => chooseVenue(onPick)} className={`${FIELD} mt-1 flex items-center justify-between text-left`}>
          <span className={venue ? 'truncate' : 'text-ink-3'}>{venue ? `${venue.name}, ${venue.city}` : 'Halle wählen'}</span>
          <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
        </button>
      </div>
    )
  }

  let title = ''
  let body: ReactNode = null
  let footer: ReactNode = null

  /** Team fehlt: über den Kalender des Verbands, sonst ohne */
  function addTeam(sport: Sport, name = '') {
    setTeamForm({ ...EMPTY_TEAM, sport, name })
    setLink('')
    setCalendar('')
    setNotice('')
    go({ k: 'link', sport })
  }

  if (step.k === 'sport') {
    title = 'Welche Sportart?'
    const q = query.trim()
    const found = q ? clubs.filter((club) => matches(q, club.name)).slice(0, 20) : []
    const count = (sport: Sport) => clubs.filter((c) => c.sport === sport).length
    body = (
      <>
        <p className="t-body mt-1 text-ink-2">Tipp auf deine Sportart. Danach wählst du Verein und Team.</p>
        <label className="relative mt-4 block">
          <span className="sr-only">Verein suchen</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Oder Verein suchen" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {q && (
          <div className="mt-2">
            {found.map((club) => (
              <Row
                key={`${club.sport}:${club.name}`}
                title={club.name}
                meta={`${SPORT_LABEL[club.sport]}, ${club.teams.map((t) => [t.label, leagueName(leagueById.get(t.leagueId))].filter(Boolean).join(' ')).join(', ')}`}
                lead={<SportArt sport={club.sport} size={32} />}
                onClick={() => go({ k: 'club', name: club.name, sport: club.sport })}
              />
            ))}
            {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Kein Verein mit diesem Namen. Wähl deine Sportart, dann kannst du ihn verbinden.</p>}
          </div>
        )}
        <div className="mt-5">
          <SportTiles
            meta={(sport) => ((n) => (n === 0 ? 'Noch kein Verein' : n === 1 ? '1 Verein' : `${n} Vereine`))(count(sport))}
            onPick={(sport) => {
              setQuery('')
              go({ k: 'clubs', sport })
            }}
          />
        </div>
      </>
    )
  }

  if (step.k === 'clubs') {
    title = 'Dein Verein'
    const sport = step.sport
    const all = clubs.filter((club) => club.sport === sport)
    const found = all.filter((club) => matches(query, club.name))
    body = (
      <>
        <div className="mt-1 flex items-center gap-2">
          <SportArt sport={sport} size={28} />
          <p className="t-meta text-ink-2">{SPORT_LABEL[sport]}</p>
        </div>
        {all.length === 0 ? (
          <div className="card mt-5 p-5 text-center">
            <Art name="tour-start" className="h-28 w-auto" />
            <p className="t-title mt-3">Du bist der Erste</p>
            <p className="t-body mt-1 text-ink-2">
              Bei {SPORT_LABEL[sport]} ist noch kein Verein dabei. Verbinde den Kalender deines Teams, dann legen wir Verein, Team und Spiele für dich an.
            </p>
          </div>
        ) : (
          <>
            <label className="relative mt-4 block">
              <span className="sr-only">Verein suchen</span>
              <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
              <input className={`${FIELD} pl-12`} placeholder="Verein suchen" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="mt-2">
              {found.map((club) => (
                <Row
                  key={club.name}
                  title={club.name}
                  meta={club.teams.length === 1 ? '1 Team' : `${club.teams.length} Teams`}
                  onClick={() => go({ k: 'club', name: club.name, sport })}
                />
              ))}
            </div>
            {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Kein Verein mit diesem Namen.</p>}
          </>
        )}
      </>
    )
    footer = (
      <Button
        variant={all.length === 0 || found.length === 0 ? 'primary' : 'secondary'}
        icon={<Plus size={20} aria-hidden />}
        onClick={() => addTeam(sport, query.trim())}
      >
        {all.length === 0 ? 'Kalender verbinden' : 'Mein Verein fehlt'}
      </Button>
    )
  }

  if (step.k === 'club') {
    title = step.name
    const sport = step.sport
    const club = clubs.find((c) => c.name === step.name && c.sport === sport)
    body = (
      <>
        <p className="t-body mt-1 text-ink-2">In welchem Team spielst du? Ein Tipp, und du bist dabei.</p>
        <div className="mt-2">
          {club?.teams.map((team) => {
            const mine = world.me.teamIds.includes(team.id)
            return (
              <Row
                key={team.id}
                title={teamTitle(team)}
                meta={[teamMeta(team), team.calendarUrl ? 'Spielplan verbunden' : 'Noch ohne Spielplan'].join(', ')}
                onClick={() => (mine && team.calendarUrl ? openTeam(team.id) : void joinTeam(team))}
                trail={
                  <span className="t-meta-strong shrink-0 rounded-full bg-surface px-3 py-2">{joining === team.id ? 'Einen Moment …' : mine ? 'Dabei' : 'Beitreten'}</span>
                }
              />
            )
          })}
        </div>
        {notice && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {notice}
          </p>
        )}
      </>
    )
    footer = (
      <Button icon={<Plus size={20} aria-hidden />} onClick={() => addTeam(sport, step.name)}>
        Mein Team fehlt
      </Button>
    )
  }

  if (step.k === 'link') {
    title = 'Kalender verbinden'
    const sport = step.sport
    const parsed = parseCalendar(calendar)
    const info = calendar ? readCalendarTeam(calendar, parsed) : null
    const rows = info ? importRows(info.teamName) : []
    const ready = rows.filter((e) => (e.venue || e.proposal) && e.state !== 'known')
    // Schon erfasst? Zuerst am Kalender selbst erkennen, dann am Namen
    const owner = info ? ownerOf(rows, link) : null
    const existing = info
      ? (owner?.team ??
        findTeam(
          world.teams.filter((t) => {
            const league = leagueById.get(t.leagueId)!
            return league.sport === sport && normalize(league.name) === normalize(info.league)
          }),
          info.teamName,
        ))
      : undefined
    const already = existing ? world.me.teamIds.includes(existing.id) : false
    // Was das bestehende Team zur selben Zeit schon im Spielplan hat, ist nicht neu
    const taken = new Set(existing ? world.matches.filter((m) => m.home.id === existing.id || m.away.id === existing.id).map((m) => m.start.getTime()) : [])
    const fresh = ready.filter((e) => !taken.has(e.start.getTime()))
    const clubKnown = info ? clubs.some((c) => c.sport === sport && normalize(c.name) === normalize(info.club)) : false
    const newVenues = new Set(ready.filter((e) => !e.venue && e.proposal).map((e) => placeKey(e.proposal!.name, e.proposal!.city))).size
    // Heimhalle: Ort aus dem Vereinsnamen, sonst die meisten Heimspiele ausserhalb von Runden
    const home = info ? homeLocation(rows.filter((e) => e.venue || e.proposal), info.club) : null
    const homeRow = rows.find((e) => e.location === home)
    const linkable = (LINK_SPORTS as readonly Sport[]).includes(sport)
    body = (
      <>
        <p className="t-body mt-1 text-ink-2">
          Mit dem Kalender deines Teams legen wir Verein, Team, Spiele und Hallen für dich an. Und neue Spiele kommen von selbst dazu.
        </p>
        <CalendarGuide sport={sport} />
        <input
          ref={file}
          type="file"
          accept=".ics,text/calendar"
          className="hidden"
          onChange={async (e) => {
            const chosen = e.target.files?.[0]
            if (chosen) {
              setNotice('')
              setLink('')
              setCalendar(await chosen.text())
            }
          }}
        />
        {!linkable && (
          <Button className="mt-4" onClick={() => file.current?.click()}>
            Kalenderdatei wählen
          </Button>
        )}
        {linkable && (
          <>
        <Field label="Kalender-Link" type="url" inputMode="url" placeholder={CALENDAR_GUIDE[sport].placeholder} value={link} onChange={(e) => setLink(e.target.value)} />
        <Button
          className="mt-3"
          disabled={!link.trim() || loading}
          onClick={async () => {
            setLoading(true)
            setNotice('')
            setCalendar('')
            try {
              setCalendar(await fetchCalendar(link))
            } catch (error) {
              setNotice((error as Error).message)
            }
            setLoading(false)
          }}
        >
          {loading ? 'Wird abgerufen …' : 'Kalender abrufen'}
        </Button>
          </>
        )}
        {notice && (
          <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
            {notice}
          </p>
        )}
        {calendar && !info && <p className="t-meta mt-4 text-ink-2">In diesem Kalender ist kein Team zu erkennen. Leg das Team ohne Kalender an.</p>}
        {info && existing && !loading && (
          <p role="status" className="t-meta mt-4 rounded-md bg-surface p-3">
            <span className="t-meta-strong block text-ink">Dieses Team gibt es schon</span>
            {owner && owner.by === 'games'
              ? `${owner.shared} von ${rows.length} Spielen stehen im Spielplan von ${teamTitle(existing)}. `
              : `${teamTitle(existing)} ist mit diesem Kalender schon erfasst. `}
            {already ? 'Du spielst dort bereits.' : 'Du trittst bei, statt es doppelt anzulegen.'}
          </p>
        )}
        {info && (
          <div className="mt-6">
            {existing ? (
              <Row title={teamTitle(existing)} meta={teamMeta(existing)} lead={<SportIcon sport={leagueById.get(existing.leagueId)?.sport ?? sport} size={24} aria-hidden />} />
            ) : (
              <>
                <Row title={info.club} meta={clubKnown ? 'Verein ist schon erfasst' : 'Neuer Verein'} lead={<SportIcon sport={sport} size={24} aria-hidden />} />
                <Row title={info.teamName} meta={`${info.league}, neues Team`} />
              </>
            )}
            <Row
              title={rows.length === 1 ? '1 Spiel im Kalender' : `${rows.length} Spiele im Kalender`}
              meta={
                [
                  fresh.length === rows.length ? '' : `${fresh.length} neu`,
                  newVenues ? (newVenues === 1 ? '1 neue Halle' : `${newVenues} neue Hallen`) : '',
                  homeRow ? `Heimspiele: ${homeRow.venue?.name ?? homeRow.proposal?.name}` : '',
                ]
                  .filter(Boolean)
                  .join(', ') || undefined
              }
            />
          </div>
        )}
        <button
          type="button"
          className="t-meta-strong mt-6 flex h-11 items-center"
          onClick={() => {
            setTeamForm({ ...EMPTY_TEAM, sport, name: info?.club ?? teamForm.name, label: info?.label ?? '', league: info?.league ?? '' })
            go({ k: 'newTeam' })
          }}
        >
          Ohne Kalender anlegen
        </button>
        {linkable && (
          <button type="button" className="t-meta-strong flex h-11 items-center" onClick={() => file.current?.click()}>
            Kalenderdatei statt Link wählen
          </button>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!info || loading}
        onClick={async () => {
          if (!info) return
          setLoading(true)
          setNotice('')
          try {
            const created = await createMissingVenues(ready)
            const venueId = homeRow ? (homeRow.venue?.id ?? created.get(homeRow.location) ?? null) : null
            let team = existing
            if (team) await setMyTeam(team.id, true)
            else team = await createTeam({ name: info.club, label: info.label, sport, league: info.league, venueId })
            const message = await importFixtures(team.id, ready, created, link)
            finish(team.id, `${already ? '' : existing ? 'Du bist im Team. ' : 'Team angelegt. '}${message}`)
          } catch {
            setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setLoading(false)
        }}
      >
        {loading ? (existing ? 'Einen Moment …' : 'Wird angelegt …') : already ? 'Zum Team' : existing ? (fresh.length ? 'Beitreten und Spiele übernehmen' : 'Beitreten') : 'Team anlegen'}
      </Button>
    )
  }

  if (step.k === 'newTeam') {
    title = 'Team anlegen'
    const leagues = world.leagues.filter((l) => l.sport === teamForm.sport && leagueName(l))
    const ready = teamForm.name.trim().length > 1 && teamForm.league.trim().length > 1
    body = (
      <>
        <Field label="Verein" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
        <Field label="Team (optional)" placeholder="z. B. Herren 2" value={teamForm.label} onChange={(e) => setTeamForm({ ...teamForm, label: e.target.value })} />
        <p className="t-meta mt-4 text-ink-2">Sportart</p>
        <div className="no-scrollbar -mx-4 mt-1 flex gap-2 overflow-x-auto px-4">
          {ALL_SPORTS.map((sport) => (
            <Chip key={sport} active={teamForm.sport === sport} onToggle={() => setTeamForm({ ...teamForm, sport, league: '' })}>
              {SPORT_LABEL[sport]}
            </Chip>
          ))}
        </div>
        <Field label="Liga" placeholder="z. B. 2. Liga" list="ligen" value={teamForm.league} onChange={(e) => setTeamForm({ ...teamForm, league: e.target.value })} />
        <datalist id="ligen">
          {leagues.map((l) => (
            <option key={l.id} value={l.name} />
          ))}
        </datalist>
        {venueButton('Heimhalle (optional)', teamForm.venueId, (venue) => setTeamForm((f) => ({ ...f, venueId: venue.id })))}
        {notice && (
          <p role="alert" className="t-meta mt-4 text-fan-text">
            {notice}
          </p>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!ready || loading}
        onClick={async () => {
          setLoading(true)
          setNotice('')
          try {
            const team = await createTeam(teamForm)
            setTeamForm(EMPTY_TEAM)
            finish(team.id, 'Team angelegt. Hol jetzt den Spielplan.')
          } catch {
            setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setLoading(false)
        }}
      >
        Team anlegen
      </Button>
    )
  }

  const team = 'teamId' in step ? world.teams.find((t) => t.id === step.teamId) : undefined

  if (step.k === 'import' && team) {
    title = team.calendarUrl ? 'Spielplan aktualisieren' : 'Spielplan holen'
    const events = importRows(team.name)
    const ready = events.filter((e) => (e.venue || e.proposal) && e.state !== 'known')
    const unchanged = events.filter((e) => e.state === 'known').length
    const newVenues = new Set(ready.filter((e) => !e.venue && e.proposal).map((e) => placeKey(e.proposal!.name, e.proposal!.city))).size
    // Der Kalender gehört schon einem anderen Team: dort beitreten statt doppelt führen
    const owner = events.length ? ownerOf(events, link) : null
    const other = owner && owner.team.id !== team.id && team.calendarUrl !== normalizeCalendarLink(link) ? owner.team : null
    // Ein Team ohne ein einziges Spiel war nur ein Versuch und muss nicht in der Liste bleiben
    const empty = teamMatches(world, team.id, now()).upcoming.length + teamMatches(world, team.id, now()).played.length === 0
    body = (
      <>
        {team.calendarUrl ? (
          <p className="t-meta mt-1 text-ink-2">Der Kalender ist verbunden. Neue und verschobene Spiele holst du hier mit einem Tipp.</p>
        ) : (
          <>
            <p className="t-body mt-1 text-ink-2">Verbinde den Kalender deines Teams. Dann stehen alle Spiele da, und neue kommen von selbst dazu.</p>
            <CalendarGuide sport={leagueById.get(team.leagueId)?.sport ?? 'unihockey'} />
          </>
        )}
        <Field label="Kalender-Link" type="url" inputMode="url" placeholder="webcal://… oder https://…" value={link} onChange={(e) => setLink(e.target.value)} />
        <Button
          className="mt-3"
          disabled={!link.trim() || loading}
          onClick={async () => {
            setLoading(true)
            setNotice('')
            try {
              setCalendar(await fetchCalendar(link))
            } catch (error) {
              setNotice((error as Error).message)
            }
            setLoading(false)
          }}
        >
          {loading ? 'Wird abgerufen …' : 'Kalender abrufen'}
        </Button>
        {notice && (
          <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
            {notice}
          </p>
        )}
        {other && (
          <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
            <span className="t-meta-strong block text-ink">Diese Spiele gehören schon zu {teamTitle(other)}</span>
            Tritt dort bei, dann hast du den Spielplan sofort und deine Mitspieler finden dich.
            {empty ? ` ${teamTitle(team)} hat noch keine Spiele und verschwindet aus deiner Liste.` : ''}
          </p>
        )}

        <details className="mt-6">
          <summary className="t-meta-strong flex h-11 cursor-pointer items-center">Ohne Link: Datei oder Text</summary>
          <input
            ref={file}
            type="file"
            accept=".ics,text/calendar"
            className="hidden"
            onChange={async (e) => {
              const chosen = e.target.files?.[0]
              if (chosen) setCalendar(await chosen.text())
            }}
          />
          <div className="mt-2 flex gap-2">
            <Button onClick={() => file.current?.click()}>Datei wählen</Button>
            <Button onClick={() => setCalendar(sampleCalendar(world, team))}>Beispiel einfügen</Button>
          </div>
          <label className="mt-4 block">
            <span className="t-meta text-ink-2">Inhalt der Kalenderdatei</span>
            <textarea
              className={`${FIELD} mt-1 block h-24 resize-none py-3 font-mono text-[12px] leading-4`}
              value={calendar}
              onChange={(e) => setCalendar(e.target.value)}
              placeholder="BEGIN:VCALENDAR …"
            />
          </label>
        </details>

        {calendar.trim() && events.length === 0 && <p className="t-meta mt-4 text-ink-2">In diesem Kalender stehen keine Termine.</p>}
        {events.length > 0 && (
          <>
            <h3 className="t-title mt-8">{events.length === 1 ? '1 Termin' : `${events.length} Termine`}</h3>
            {unchanged > 0 && (
              <p className="t-meta mt-1 text-ink-2">{unchanged === events.length ? 'Alle sind schon erfasst und unverändert.' : `${unchanged} davon sind schon erfasst und unverändert.`}</p>
            )}
            <div className="mt-1">
              {events.map((event, index) => (
                <div key={event.uid ?? index} className={['border-b border-line py-3', event.state === 'known' ? 'text-ink-3' : ''].join(' ')}>
                  <p className="t-body-strong">{event.home ? `gegen ${event.opponent}` : `bei ${event.opponent}`}</p>
                  <p className={['t-meta', event.state === 'known' ? '' : 'text-ink-2'].join(' ')}>
                    {formatDateShort(event.start)}, {formatTime(event.start)}, {event.home ? 'Heimspiel' : 'Auswärtsspiel'}
                    {event.state === 'moved' && ', verschoben'}
                    {event.state === 'known' && ', schon erfasst'}
                  </p>
                  {event.state !== 'known' &&
                    (event.venue ? (
                      <p className="t-meta text-ink-2">
                        {event.venue.name}, {event.venue.city}
                      </p>
                    ) : event.proposal ? (
                      <p className="t-meta text-ink-2">
                        {event.proposal.approx
                          ? `Neuer Ort: ${placeLabel(event.proposal)}, noch nicht auf der Karte`
                          : `Neue Halle: ${event.proposal.name}, ${event.proposal.city} (${event.proposal.canton})`}
                      </p>
                    ) : null)}
                  {event.state !== 'known' && !assigned[event.location] && !(event.venue && event.geo) && (
                    <button
                      type="button"
                      className={['t-meta-strong -mb-2 flex h-11 items-center gap-1', event.venue || event.proposal ? 'text-ink' : 'text-fan-text'].join(' ')}
                      onClick={() => chooseVenue((venue) => setAssigned((prev) => ({ ...prev, [event.location]: venue.id })))}
                    >
                      {event.venue || event.proposal ? 'Andere Halle wählen' : `Halle zuordnen${event.location ? `: ${event.location}` : ''}`}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {events.some((e) => !e.venue && !e.proposal && e.state !== 'known') && (
              <p className="t-meta mt-3 text-ink-2">Termine ohne Halle werden nicht importiert. Eine Zuordnung gilt für alle Termine am selben Ort.</p>
            )}
            {newVenues > 0 && (
              <p className="t-meta mt-3 text-ink-2">
                {newVenues === 1 ? 'Eine Halle fehlt noch und wird' : `${newVenues} Hallen fehlen noch und werden`} angelegt. Standorte: Kalender und © swisstopo.
              </p>
            )}
          </>
        )}
      </>
    )
    footer = other ? (
      <Button
        variant="primary"
        disabled={loading}
        onClick={async () => {
          setLoading(true)
          setNotice('')
          try {
            await setMyTeam(other.id, true)
            if (empty) await setMyTeam(team.id, false)
            finish(other.id, `Du spielst jetzt bei ${teamTitle(other)}.`)
          } catch {
            setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setLoading(false)
        }}
      >
        Bei {teamTitle(other)} beitreten
      </Button>
    ) : (
      <Button
        variant="primary"
        disabled={ready.length === 0 || loading}
        onClick={async () => {
          setLoading(true)
          setNotice('')
          try {
            const created = await createMissingVenues(ready)
            finish(team.id, await importFixtures(team.id, ready, created, link))
          } catch {
            setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setLoading(false)
        }}
      >
        {ready.length === 1 ? '1 Spiel übernehmen' : `${ready.length} Spiele übernehmen`}
      </Button>
    )
  }

  if (step.k === 'fixture' && team) {
    title = 'Spiel hinzufügen'
    const opponents = world.teams.filter((t) => t.leagueId === team.leagueId && t.id !== team.id)
    const ready = fixture.opponent.trim().length > 1 && fixture.date && fixture.time && fixture.venueId
    body = (
      <>
        <Field label="Gegner" list="gegner" value={fixture.opponent} onChange={(e) => setFixture({ ...fixture, opponent: e.target.value })} />
        <datalist id="gegner">
          {opponents.map((t) => (
            <option key={t.id} value={t.name} />
          ))}
        </datalist>
        <div className="mt-4 flex gap-2">
          <Chip active={fixture.home} onToggle={() => setFixture({ ...fixture, home: true, venueId: team.venueId })}>
            Heimspiel
          </Chip>
          <Chip active={!fixture.home} onToggle={() => setFixture({ ...fixture, home: false, venueId: null })}>
            Auswärtsspiel
          </Chip>
        </div>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Field label="Datum" type="date" value={fixture.date} onChange={(e) => setFixture({ ...fixture, date: e.target.value })} />
          </div>
          <div className="w-32">
            <Field label="Anspielzeit" type="time" value={fixture.time} onChange={(e) => setFixture({ ...fixture, time: e.target.value })} />
          </div>
        </div>
        {venueButton('Halle', fixture.venueId, (venue) => setFixture((f) => ({ ...f, venueId: venue.id })))}
        {notice && (
          <p role="alert" className="t-meta mt-4 text-fan-text">
            {notice}
          </p>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!ready || loading}
        onClick={async () => {
          setLoading(true)
          setNotice('')
          try {
            const { added } = await addFixtures(team.id, [
              { opponent: fixture.opponent, home: fixture.home, start: new Date(`${fixture.date}T${fixture.time}`).toISOString(), venueId: fixture.venueId! },
            ])
            finish(team.id, added ? 'Spiel hinzugefügt.' : 'Zu dieser Zeit steht schon ein Spiel im Spielplan.')
          } catch {
            setNotice('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setLoading(false)
        }}
      >
        Spiel hinzufügen
      </Button>
    )
  }

  if (step.k === 'venue') {
    title = 'Halle wählen'
    const found = halls.filter((v) => matches(venueQuery, `${v.name} ${v.city}`)).sort((a, b) => a.name.localeCompare(b.name, 'de'))
    body = (
      <>
        <label className="relative mt-4 block">
          <span className="sr-only">Halle oder Ort</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Halle oder Ort" value={venueQuery} onChange={(e) => setVenueQuery(e.target.value)} />
        </label>
        <div className="mt-2">
          {found.slice(0, 40).map((venue) => (
            <Row
              key={venue.id}
              title={venue.name}
              meta={`${venue.city}, ${CANTON_NAME[venue.canton] ?? venue.canton}`}
              onClick={() => {
                pick.current(venue)
                back()
              }}
            />
          ))}
        </div>
        {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Keine Halle gefunden.</p>}
        <Button
          className="mt-4"
          icon={<Plus size={20} aria-hidden />}
          onClick={() => {
            setVenueForm({ ...EMPTY_VENUE, name: venueQuery.trim() })
            go({ k: 'newVenue' })
          }}
        >
          Neue Halle erfassen
        </Button>
      </>
    )
  }

  if (step.k === 'newVenue') {
    title = 'Halle erfassen'
    const ready = venueForm.name.trim().length > 2 && venueForm.city.trim().length > 1 && venueForm.lat !== 0
    body = (
      <>
        <Field label="Name" placeholder="z. B. Turnhalle Breiti" value={venueForm.name} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })} />
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <Field label="Ort" value={venueForm.city} onChange={(e) => setVenueForm({ ...venueForm, city: e.target.value })} />
          </div>
          <div className="w-28">
            <Field label="Kanton">
              <select className={`${FIELD} mt-1 block appearance-none`} value={venueForm.canton} onChange={(e) => setVenueForm({ ...venueForm, canton: e.target.value })}>
                {Object.keys(CANTON_NAME).sort().map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <Chip active={venueForm.kind === 'halle'} onToggle={() => setVenueForm({ ...venueForm, kind: 'halle' })}>
            Halle
          </Chip>
          <Chip active={venueForm.kind === 'stadion'} onToggle={() => setVenueForm({ ...venueForm, kind: 'stadion' })}>
            Platz oder Stadion
          </Chip>
        </div>
        <p className="t-meta mt-4 text-ink-2">Standort: Karte schieben, bis die Nadel auf der Halle steht</p>
        <Suspense fallback={<div className="t-meta mt-3 grid h-64 place-items-center rounded-md bg-surface text-ink-2">Karte lädt</div>}>
          <MapPicker onChange={({ lat, lng }) => setVenueForm((f) => ({ ...f, lat, lng }))} />
        </Suspense>
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!ready}
        onClick={async () => {
          const venue = await createVenue({ ...venueForm, name: venueForm.name.trim(), city: venueForm.city.trim() })
          pick.current(venue)
          // Zurück über die Hallensuche hinaus zum Formular, das die Halle braucht
          setSteps((prev) => prev.slice(0, -2))
        }}
      >
        Halle speichern
      </Button>
    )
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label={title}
      footer={footer}
      lead={
        steps.length > 1 && (
          <button type="button" aria-label="Zurück" onClick={() => { setNotice(''); back() }} className="grid size-11 place-items-center rounded-full active:bg-surface">
            <ArrowLeft size={24} aria-hidden />
          </button>
        )
      }
    >
      <div className="px-4 pb-8">
        <h2 className="t-display">{title}</h2>
        {team && (step.k === 'import' || step.k === 'fixture') && <p className="t-meta mt-1 text-ink-2">{teamTitle(team)}</p>}
        {body}
      </div>
    </Sheet>
  )
}

/** Sportart, Verein und Team wählen oder per Kalender-Link anlegen, Spielplan erfassen */
export function TeamFlow() {
  const { teamFlow, closeTeamFlow } = useUi()
  if (!teamFlow) return null
  const fresh = teamFlow.teamId === null ? teamFlow : null
  const start: Step =
    teamFlow.teamId !== null
      ? { k: teamFlow.step, teamId: teamFlow.teamId }
      : fresh?.create !== undefined
        ? { k: 'newTeam' }
        : fresh?.sport
          ? { k: 'clubs', sport: fresh.sport }
          : { k: 'sport' }
  return (
    <Flow
      key={teamFlow.teamId ? `${teamFlow.teamId}:${teamFlow.step}` : 'suche'}
      start={start}
      initialName={fresh?.create}
      onboarding={fresh?.onboarding}
      onClose={closeTeamFlow}
    />
  )
}
