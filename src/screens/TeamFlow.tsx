import { ArrowLeft, CaretRight, Check, MagnifyingGlass, Plus } from '@phosphor-icons/react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CANTON_NAME } from '../domain/cantons'
import { now } from '../domain/clock'
import { addDays, formatDateShort, formatTime } from '../domain/dates'
import { calendarFetchPath, fetchCalendar, LINK_SPORTS, normalizeCalendarLink } from '../domain/calendarLink'
import { cantonAt, loadCantonShapes, type CantonShape } from '../domain/geo'
import { readCalendarTeam } from '../domain/calendarTeam'
import { findVenue, normalize, parseCalendar, readFixture, venueFromLocation } from '../domain/ics'
import { SPORT_LABEL, type Sport, type Team, type Venue } from '../domain/types'
import type { World } from '../domain/world'
// Die Kartenauswahl braucht MapLibre; das lädt erst bei Bedarf
const MapPicker = lazy(() => import('../map/MapPicker').then((m) => ({ default: m.MapPicker })))
import { useAppData } from '../state/AppData'
import { teamUrl, useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field, FIELD } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball', 'eishockey']

type Step =
  | { k: 'sport' }
  | { k: 'clubs'; sport: Sport }
  | { k: 'club'; name: string; sport: Sport }
  | { k: 'link'; sport: Sport }
  | { k: 'newTeam' }
  | { k: 'team'; teamId: string }
  | { k: 'invite'; teamId: string }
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

function Flow({ start, initialName, onClose }: { start: Step; initialName?: string; onClose(): void }) {
  const { world, createTeam, createVenue, setMyTeam, addFixtures, setTeamCalendar, inviteToTeam } = useAppData()
  const { openMatch } = useUi()
  const [steps, setSteps] = useState<Step[]>([start])
  const step = steps[steps.length - 1]
  const go = (next: Step) => setSteps((prev) => [...prev, next])
  const back = () => setSteps((prev) => prev.slice(0, -1))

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
  /** Zuordnung Ortstext aus dem Kalender zu Halle */
  const [assigned, setAssigned] = useState<Record<string, string>>({})
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState('')
  // Wohin die gewählte Halle gehört, wenn die Hallensuche offen ist
  const pick = useRef<(venue: Venue) => void>(() => undefined)
  const file = useRef<HTMLInputElement>(null)

  const venueById = useMemo(() => new Map(world.venues.map((v) => [v.id, v])), [world])
  const leagueById = useMemo(() => new Map(world.leagues.map((l) => [l.id, l])), [world])
  const teamMeta = (team: Team) => {
    const league = leagueById.get(team.leagueId)!
    return [team.label, SPORT_LABEL[league.sport], league.name].filter(Boolean).join(', ')
  }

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
    const known = new Map(world.matches.flatMap((m) => (m.match.externalId ? [[m.match.externalId, m] as const] : [])))
    const events = parseCalendar(calendar).map((event) => {
      const chosen = assigned[event.location] ? venueById.get(assigned[event.location]) : null
      const venue = chosen ?? findVenue(event.location, world.venues, event.geo)
      // Unbekannte Halle mit Koordinaten: wird beim Import angelegt
      const canton = !venue && event.geo && shapes ? cantonAt(event.geo.lat, event.geo.lng, shapes) : null
      const proposal = !venue && event.geo && canton ? { ...venueFromLocation(event.location), canton, ...event.geo } : null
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

  /** Fehlende Hallen anlegen, je Ort nur einmal */
  async function createMissingVenues(rows: ImportRow[]) {
    const created = new Map<string, string>()
    for (const event of rows) {
      if (event.venue || !event.proposal || created.has(event.location)) continue
      const p = event.proposal
      const venue = await createVenue({ name: p.name, city: p.city, canton: p.canton, kind: 'halle', lat: p.lat, lng: p.lng })
      created.set(event.location, venue.id)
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
    const parts = [
      result.added === 1 ? '1 Spiel importiert' : result.added ? `${result.added} Spiele importiert` : '',
      result.moved ? (result.moved === 1 ? '1 verschobenes nachgeführt' : `${result.moved} verschobene nachgeführt`) : '',
      created.size ? (created.size === 1 ? '1 Halle angelegt' : `${created.size} Hallen angelegt`) : '',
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

  /** Team fehlt: bei Unihockey über den Kalender-Link, sonst von Hand */
  function addTeam(sport: Sport, name = '') {
    setTeamForm({ ...EMPTY_TEAM, sport, name })
    setLink('')
    setCalendar('')
    setNotice('')
    go({ k: 'link', sport })
  }

  if (step.k === 'sport') {
    title = 'Dein Team'
    const q = query.trim()
    const found = q ? clubs.filter((club) => matches(q, club.name)).slice(0, 20) : []
    body = (
      <>
        <label className="relative mt-4 block">
          <span className="sr-only">Team oder Verein</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Team oder Verein suchen" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {q ? (
          <div className="mt-2">
            {found.map((club) => (
              <Row
                key={`${club.sport}:${club.name}`}
                title={club.name}
                meta={`${SPORT_LABEL[club.sport]}, ${club.teams.map((t) => [t.label, leagueById.get(t.leagueId)!.name].filter(Boolean).join(' ')).join(', ')}`}
                lead={<SportIcon sport={club.sport} size={24} aria-hidden />}
                onClick={() => go({ k: 'club', name: club.name, sport: club.sport })}
              />
            ))}
            {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Kein Team mit diesem Namen.</p>}
          </div>
        ) : (
          <div className="mt-2">
            <p className="t-meta mt-2 text-ink-2">Oder nach Sportart</p>
            {SPORTS.map((sport) => (
              <Row
                key={sport}
                title={SPORT_LABEL[sport]}
                meta={`${clubs.filter((c) => c.sport === sport).length} Vereine`}
                lead={<SportIcon sport={sport} size={24} aria-hidden />}
                onClick={() => {
                  setQuery('')
                  go({ k: 'clubs', sport })
                }}
              />
            ))}
          </div>
        )}
      </>
    )
    footer = (
      <Button
        icon={<Plus size={20} aria-hidden />}
        onClick={() => {
          setTeamForm({ ...EMPTY_TEAM, name: q })
          go({ k: 'newTeam' })
        }}
      >
        Team fehlt? Selbst erfassen
      </Button>
    )
  }

  if (step.k === 'clubs') {
    title = SPORT_LABEL[step.sport]
    const sport = step.sport
    const found = clubs.filter((club) => club.sport === sport && matches(query, club.name))
    body = (
      <>
        <label className="relative mt-4 block">
          <span className="sr-only">Verein</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Verein suchen" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="mt-2">
          {found.map((club) => (
            <Row
              key={club.name}
              title={club.name}
              meta={club.teams.map((t) => [t.label, leagueById.get(t.leagueId)!.name].filter(Boolean).join(' ')).join(', ')}
              onClick={() => go({ k: 'club', name: club.name, sport })}
            />
          ))}
        </div>
        {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Kein Verein mit diesem Namen. Füge dein Team hinzu.</p>}
      </>
    )
    footer = (
      <Button icon={<Plus size={20} aria-hidden />} onClick={() => addTeam(sport, query.trim())}>
        Team hinzufügen
      </Button>
    )
  }

  if (step.k === 'club') {
    title = step.name
    const sport = step.sport
    const club = clubs.find((c) => c.name === step.name && c.sport === sport)
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">In welchem Team spielst du?</p>
        <div className="mt-2">
          {club?.teams.map((team) => <Row key={team.id} title={teamTitle(team)} meta={teamMeta(team)} onClick={() => go({ k: 'team', teamId: team.id })} />)}
        </div>
        <p className="t-meta mt-4 text-ink-2">Dein Team fehlt?</p>
      </>
    )
    footer = (
      <Button icon={<Plus size={20} aria-hidden />} onClick={() => addTeam(sport, step.name)}>
        Team hinzufügen
      </Button>
    )
  }

  if (step.k === 'link') {
    title = 'Team hinzufügen'
    const sport = step.sport
    const parsed = parseCalendar(calendar)
    const info = calendar ? readCalendarTeam(calendar, parsed) : null
    const rows = info ? importRows(info.teamName) : []
    const ready = rows.filter((e) => (e.venue || e.proposal) && e.state !== 'known')
    const existing = info
      ? world.teams.find(
          (t) =>
            leagueById.get(t.leagueId)!.sport === sport &&
            normalize(t.name) === normalize(info.club) &&
            (t.label ?? '') === (info.label ?? '') &&
            normalize(leagueById.get(t.leagueId)!.name) === normalize(info.league),
        )
      : undefined
    const clubKnown = info ? clubs.some((c) => c.sport === sport && normalize(c.name) === normalize(info.club)) : false
    const newVenues = new Set(ready.filter((e) => !e.venue).map((e) => e.location)).size
    // Heimhalle: Ort, an dem die meisten Heimspiele stattfinden
    const homeCount = new Map<string, number>()
    for (const e of rows) if (e.home && (e.venue || e.proposal)) homeCount.set(e.location, (homeCount.get(e.location) ?? 0) + 1)
    const homeLocation = [...homeCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    const homeRow = rows.find((e) => e.location === homeLocation)
    const linkable = (LINK_SPORTS as readonly Sport[]).includes(sport)
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">
          {sport === 'unihockey'
            ? 'Öffne dein Team im Unihockey Hub, kopiere den Link zum Kalender-Abo (beginnt mit webcal://) und füge ihn hier ein.'
            : sport === 'fussball'
              ? 'Öffne dein Team im Matchcenter des FVRZ, kopiere den Link zum Kalender (endet mit format=ics) und füge ihn hier ein. Andere Regionalverbände: Datei herunterladen und wählen.'
              : 'Lade den Spielplan deines Teams beim Verband als Kalenderdatei (.ics) herunter und wähle sie hier.'}{' '}
          Verein, Team, Spiele und fehlende Hallen werden angelegt.
        </p>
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
        <Field label="Kalender-Link" type="url" inputMode="url" placeholder={sport === 'unihockey' ? 'webcal://…' : 'https://matchcenter.fvrz.ch/…'} value={link} onChange={(e) => setLink(e.target.value)} />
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
        {calendar && !info && <p className="t-meta mt-4 text-ink-2">In diesem Kalender ist kein Team zu erkennen. Leg das Team von Hand an.</p>}
        {info && (
          <div className="mt-6">
            <Row title={info.club} meta={clubKnown ? 'Verein ist schon erfasst' : 'Neuer Verein'} lead={<SportIcon sport={sport} size={24} aria-hidden />} />
            <Row title={info.teamName} meta={`${info.league}, ${existing ? 'schon erfasst, du trittst bei' : 'neues Team'}`} />
            <Row
              title={rows.length === 1 ? '1 Spiel im Kalender' : `${rows.length} Spiele im Kalender`}
              meta={
                [
                  ready.length === rows.length ? '' : `${ready.length} neu`,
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
          Von Hand anlegen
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
          const created = await createMissingVenues(ready)
          const venueId = homeRow ? (homeRow.venue?.id ?? created.get(homeRow.location) ?? null) : null
          let team = existing
          if (team) await setMyTeam(team.id, true)
          else team = await createTeam({ name: info.club, label: info.label, sport, league: info.league, venueId })
          const message = await importFixtures(team.id, ready, created, link)
          setLoading(false)
          setNotice(`${existing ? 'Du bist im Team.' : 'Team angelegt.'} ${message}`)
          setSteps([{ k: 'team', teamId: team.id }])
        }}
      >
        {loading ? 'Wird angelegt …' : existing ? 'Beitreten und Spiele übernehmen' : 'Team anlegen'}
      </Button>
    )
  }

  if (step.k === 'newTeam') {
    title = 'Team anlegen'
    const leagues = world.leagues.filter((l) => l.sport === teamForm.sport)
    const ready = teamForm.name.trim().length > 1 && teamForm.league.trim().length > 1
    body = (
      <>
        <Field label="Verein" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
        <Field label="Team (optional)" placeholder="z. B. Herren 2" value={teamForm.label} onChange={(e) => setTeamForm({ ...teamForm, label: e.target.value })} />
        <p className="t-meta mt-4 text-ink-2">Sportart</p>
        <div className="no-scrollbar -mx-4 mt-1 flex gap-2 overflow-x-auto px-4">
          {SPORTS.map((sport) => (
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
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!ready}
        onClick={async () => {
          const team = await createTeam(teamForm)
          setTeamForm(EMPTY_TEAM)
          setNotice('Team angelegt. Lade jetzt deine Teamkollegen ein und erfasse den Spielplan.')
          setSteps([{ k: 'team', teamId: team.id }])
        }}
      >
        Team anlegen
      </Button>
    )
  }

  const team = 'teamId' in step ? world.teams.find((t) => t.id === step.teamId) : undefined
  const member = team ? world.me.teamIds.includes(team.id) : false
  const invites = team ? world.teamInvites.filter((i) => i.teamId === team.id) : []

  if (step.k === 'team' && !team) {
    title = 'Team nicht gefunden'
    body = <p className="t-meta mt-2 text-ink-2">Dieses Team gibt es auf diesem Gerät nicht. Selbst erfasste Teams liegen in der Demo nur lokal.</p>
    footer = <Button onClick={() => setSteps([{ k: 'sport' }])}>Team suchen</Button>
  }

  if (step.k === 'team' && team) {
    title = team.name
    const league = leagueById.get(team.leagueId)!
    const venue = team.venueId ? venueById.get(team.venueId) : null
    const mates = world.friends.filter((u) => u.teamIds.includes(team.id))
    const pending = invites.filter((i) => i.status !== 'joined')
    const upcoming = world.matches.filter((m) => (m.home.id === team.id || m.away.id === team.id) && m.start >= now())
    body = (
      <>
        <p className="t-meta mt-1 flex items-center gap-2 text-ink-2">
          <SportIcon sport={league.sport} size={20} aria-hidden />
          {teamMeta(team)}
        </p>
        {venue && (
          <p className="t-meta mt-1 text-ink-2">
            Heimspiele: {venue.name}, {venue.city}
          </p>
        )}
        {notice && (
          <p role="status" className="t-meta mt-4 rounded-md bg-surface p-3 text-ink">
            {notice}
          </p>
        )}

        <h3 className="t-title mt-8">Team</h3>
        <div className="mt-1">
          {member && <Row title="Du" lead={<Avatar user={world.me} playing />} />}
          {mates.map((user) => (
            <Row key={user.id} title={user.name} lead={<Avatar user={user} playing />} />
          ))}
          {member && pending.map((invite) => {
            const user = world.friends.find((u) => u.id === invite.toUserId)
            return user && <Row key={user.id} title={user.name} meta={invite.status === 'open' ? 'eingeladen' : 'spielt nicht hier'} lead={<Avatar user={user} />} />
          })}
        </div>
        {!member && mates.length === 0 && <p className="t-meta mt-2 text-ink-2">Noch niemand aus deinem Freundeskreis.</p>}
        {member && (
          <Button className="mt-4" onClick={() => { setPicked(new Set()); setNotice(''); go({ k: 'invite', teamId: team.id }) }}>
            Teamkollegen einladen
          </Button>
        )}

        <h3 className="t-title mt-8">Spielplan</h3>
        {upcoming.length === 0 ? (
          <p className="t-meta mt-2 text-ink-2">Noch keine kommenden Spiele. Wer den Spielplan erfasst, erfasst ihn für das ganze Team.</p>
        ) : (
          <div className="mt-1">
            {upcoming.slice(0, 5).map((info) => (
              <Row
                key={info.match.id}
                title={`${formatDateShort(info.start)}, ${formatTime(info.start)}`}
                meta={`${info.home.id === team.id ? `gegen ${info.away.name}` : `bei ${info.home.name}`}, ${info.venue.name}`}
                onClick={() => openMatch(info.match.id)}
              />
            ))}
            {upcoming.length > 5 && <p className="t-meta mt-2 text-ink-2">und {upcoming.length - 5} weitere im Tab Spiele</p>}
          </div>
        )}
        {member && (
          <div className="mt-4 flex flex-col gap-2">
            <Button
              variant={team.calendarUrl ? 'selected' : 'secondary'}
              onClick={async () => {
                setCalendar('')
                setAssigned({})
                setNotice('')
                setLink(team.calendarUrl ?? '')
                go({ k: 'import', teamId: team.id })
                // Mit hinterlegtem Abo gleich die aktuelle Fassung holen
                if (team.calendarUrl) {
                  setLoading(true)
                  try {
                    setCalendar(await fetchCalendar(team.calendarUrl))
                  } catch (error) {
                    setNotice((error as Error).message)
                  }
                  setLoading(false)
                }
              }}
            >
              {team.calendarUrl ? 'Spielplan aktualisieren' : 'Spielplan importieren'}
            </Button>
            <Button onClick={() => { setFixture({ ...EMPTY_FIXTURE, venueId: team.venueId }); go({ k: 'fixture', teamId: team.id }) }}>Spiel erfassen</Button>
          </div>
        )}
        {member && (
          <Button
            variant="quiet"
            className="mt-8"
            onClick={async () => {
              await setMyTeam(team.id, false)
              setNotice('')
            }}
          >
            Team verlassen
          </Button>
        )}
      </>
    )
    if (!member)
      footer = (
        <Button
          variant="primary"
          onClick={async () => {
            await setMyTeam(team.id, true)
            setNotice('Du spielst jetzt in diesem Team. Seine Spiele erscheinen als deine eigenen.')
          }}
        >
          Ich spiele hier
        </Button>
      )
  }

  if (step.k === 'invite' && team) {
    title = 'Teamkollegen einladen'
    const invited = new Map(invites.map((i) => [i.toUserId, i.status]))
    const open = world.friends.filter((u) => !u.teamIds.includes(team.id) && !invited.has(u.id))
    const link = teamUrl(team.id)
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">Wer annimmt, spielt in {teamTitle(team)} und sieht den Spielplan als eigene Spiele.</p>
        <div className="mt-2">
          {world.friends.map((user) => {
            const status = user.teamIds.includes(team.id) ? 'spielt hier' : invited.get(user.id) === 'open' ? 'eingeladen' : invited.has(user.id) ? 'spielt nicht hier' : null
            const on = picked.has(user.id)
            return (
              <button
                key={user.id}
                type="button"
                role="checkbox"
                aria-checked={status ? true : on}
                disabled={Boolean(status)}
                onClick={() => setPicked((prev) => { const next = new Set(prev); if (on) next.delete(user.id); else next.add(user.id); return next })}
                className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left"
              >
                <Avatar user={user} />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">{user.name}</span>
                  {status && <span className="t-meta block text-ink-2">{status}</span>}
                </span>
                {!status && (
                  <span aria-hidden className={['grid size-6 place-items-center rounded-full', on ? 'bg-ink text-paper' : 'inset-ring-2 inset-ring-ink-3'].join(' ')}>
                    {on && <Check size={16} weight="bold" />}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <Button
          className="mt-4"
          disabled={picked.size === 0 || open.length === 0}
          onClick={async () => {
            await inviteToTeam(team.id, [...picked])
            setPicked(new Set())
          }}
        >
          {picked.size > 1 ? `${picked.size} Einladungen senden` : 'Einladung senden'}
        </Button>

        <h3 className="t-title mt-8">Noch nicht in der App?</h3>
        <p className="t-meta mt-1 text-ink-2">Schick den Link in den Team-Chat. Er führt direkt zu diesem Team.</p>
        <p className="t-meta mt-3 break-all rounded-md bg-surface p-3">{link.replace(/^https?:\/\//, '')}</p>
        <Button
          className="mt-3"
          onClick={async () => {
            const text = `Wir sind mit ${teamTitle(team)} auf Sportwithme. Hier trittst du dem Team bei:`
            try {
              if (navigator.share) {
                await navigator.share({ text, url: link })
                return
              }
            } catch {
              return
            }
            const copied = await navigator.clipboard?.writeText(`${text} ${link}`).then(() => true, () => false)
            setNotice(copied ? 'Link kopiert.' : 'Link bitte von Hand kopieren.')
          }}
        >
          Link teilen
        </Button>
        {notice && <p role="status" className="t-meta mt-2 text-ink-2">{notice}</p>}
      </>
    )
  }

  if (step.k === 'import' && team) {
    title = team.calendarUrl ? 'Spielplan aktualisieren' : 'Spielplan importieren'
    const events = importRows(team.name)
    const ready = events.filter((e) => (e.venue || e.proposal) && e.state !== 'known')
    const unchanged = events.filter((e) => e.state === 'known').length
    const newVenues = new Set(ready.filter((e) => !e.venue).map((e) => e.location)).size
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">
          Am einfachsten mit dem Kalender-Abo deines Verbands: Link kopieren (beginnt oft mit webcal://) und hier einfügen. Neue und verschobene
          Spiele holst du später mit einem Tipp.
        </p>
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
                        Neue Halle: {event.proposal.name}, {event.proposal.city} ({event.proposal.canton})
                      </p>
                    ) : null)}
                  {event.state !== 'known' && !assigned[event.location] && !(event.venue && event.geo) && (
                    <button
                      type="button"
                      className={['t-meta-strong -mb-2 flex h-11 items-center gap-1', event.venue || event.proposal ? 'text-ink' : 'text-accent-pressed'].join(' ')}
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
                {newVenues === 1 ? 'Eine Halle fehlt noch und wird' : `${newVenues} Hallen fehlen noch und werden`} mit dem Standort aus dem Kalender angelegt.
              </p>
            )}
          </>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={ready.length === 0 || loading}
        onClick={async () => {
          setLoading(true)
          const created = await createMissingVenues(ready)
          const message = await importFixtures(team.id, ready, created, link)
          setLoading(false)
          setNotice(message)
          back()
        }}
      >
        {ready.length === 1 ? '1 Spiel übernehmen' : `${ready.length} Spiele übernehmen`}
      </Button>
    )
  }

  if (step.k === 'fixture' && team) {
    title = 'Spiel erfassen'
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
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!ready}
        onClick={async () => {
          const { added } = await addFixtures(team.id, [
            { opponent: fixture.opponent, home: fixture.home, start: new Date(`${fixture.date}T${fixture.time}`).toISOString(), venueId: fixture.venueId! },
          ])
          setNotice(added ? 'Spiel erfasst.' : 'Zu dieser Zeit ist bereits ein Spiel erfasst.')
          back()
        }}
      >
        Spiel speichern
      </Button>
    )
  }

  if (step.k === 'venue') {
    title = 'Halle wählen'
    const found = world.venues.filter((v) => matches(venueQuery, `${v.name} ${v.city}`)).sort((a, b) => a.name.localeCompare(b.name, 'de'))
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
        {body}
      </div>
    </Sheet>
  )
}

/** Sportart, Verein und Team wählen oder per Kalender-Link anlegen, Teamkollegen einladen, Spielplan erfassen */
export function TeamFlow() {
  const { teamFlow, closeTeamFlow } = useUi()
  if (!teamFlow) return null
  const start: Step = teamFlow.teamId ? { k: 'team', teamId: teamFlow.teamId } : teamFlow.create !== undefined ? { k: 'newTeam' } : { k: 'sport' }
  return <Flow key={teamFlow.teamId ?? 'suche'} start={start} initialName={teamFlow.create} onClose={closeTeamFlow} />
}
