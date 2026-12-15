import { ArrowLeft, CaretRight, Check, MagnifyingGlass, Plus } from '@phosphor-icons/react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { CANTON_NAME } from '../domain/cantons'
import { now } from '../domain/clock'
import { addDays, formatDateShort, formatTime } from '../domain/dates'
import { findVenue, normalize, parseCalendar, readFixture } from '../domain/ics'
import { SPORT_LABEL, type Sport, type Team, type Venue } from '../domain/types'
import type { World } from '../domain/world'
import { MapPicker } from '../map/MapPicker'
import { useAppData } from '../state/AppData'
import { teamUrl, useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field, FIELD } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball']

type Step =
  | { k: 'search' }
  | { k: 'club'; name: string }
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

function Flow({ start, onClose }: { start: Step; onClose(): void }) {
  const { world, createTeam, createVenue, setMyTeam, addFixtures, inviteToTeam } = useAppData()
  const { openMatch } = useUi()
  const [steps, setSteps] = useState<Step[]>([start])
  const step = steps[steps.length - 1]
  const go = (next: Step) => setSteps((prev) => [...prev, next])
  const back = () => setSteps((prev) => prev.slice(0, -1))

  const [query, setQuery] = useState('')
  const [teamForm, setTeamForm] = useState(EMPTY_TEAM)
  const [fixture, setFixture] = useState(EMPTY_FIXTURE)
  const [venueForm, setVenueForm] = useState(EMPTY_VENUE)
  const [venueQuery, setVenueQuery] = useState('')
  const [calendar, setCalendar] = useState('')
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
    const byName = new Map<string, { name: string; teams: Team[] }>()
    for (const team of world.teams) {
      const key = normalize(team.name)
      const club = byName.get(key) ?? { name: team.name, teams: [] }
      club.teams.push(team)
      byName.set(key, club)
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
  }, [world])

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

  if (step.k === 'search') {
    title = 'Verein suchen'
    const found = clubs.filter((club) => matches(query, club.name))
    const exact = clubs.some((club) => normalize(club.name) === normalize(query))
    body = (
      <>
        <label className="relative mt-4 block">
          <span className="sr-only">Vereinsname</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Vereinsname" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="mt-2">
          {found.map((club) => (
            <Row
              key={club.name}
              title={club.name}
              meta={club.teams.map((t) => leagueById.get(t.leagueId)!.name).join(', ')}
              onClick={() => (club.teams.length === 1 ? go({ k: 'team', teamId: club.teams[0].id }) : go({ k: 'club', name: club.name }))}
            />
          ))}
        </div>
        {found.length === 0 && <p className="t-meta mt-4 text-ink-2">Kein Verein mit diesem Namen. Du kannst ihn anlegen.</p>}
        {query.trim().length > 1 && !exact && (
          <Button
            className="mt-4"
            icon={<Plus size={20} aria-hidden />}
            onClick={() => {
              setTeamForm({ ...EMPTY_TEAM, name: query.trim() })
              go({ k: 'newTeam' })
            }}
          >
            «{query.trim()}» anlegen
          </Button>
        )}
      </>
    )
  }

  if (step.k === 'club') {
    title = step.name
    const club = clubs.find((c) => c.name === step.name)
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">In welchem Team spielst du?</p>
        <div className="mt-2">
          {club?.teams.map((team) => <Row key={team.id} title={teamMeta(team)} onClick={() => go({ k: 'team', teamId: team.id })} />)}
        </div>
        <Button
          className="mt-4"
          icon={<Plus size={20} aria-hidden />}
          onClick={() => {
            setTeamForm({ ...EMPTY_TEAM, name: step.name })
            go({ k: 'newTeam' })
          }}
        >
          Weiteres Team anlegen
        </Button>
      </>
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
    footer = <Button onClick={() => setSteps([{ k: 'search' }])}>Verein suchen</Button>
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
            <Button onClick={() => { setCalendar(''); setAssigned({}); go({ k: 'import', teamId: team.id }) }}>Kalender importieren</Button>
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
    title = 'Kalender importieren'
    const events = parseCalendar(calendar).map((event) => {
      const venue = assigned[event.location] ? venueById.get(assigned[event.location]) : findVenue(event.location, world.venues)
      return { ...event, ...readFixture(event.summary, team.name), venue: venue ?? null }
    })
    const ready = events.filter((e) => e.venue)
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">
          Die meisten Verbände bieten pro Team einen Kalender an (Datei mit Endung .ics). Wähle die Datei oder füge ihren Inhalt ein.
        </p>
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
        <div className="mt-4 flex gap-2">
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

        {calendar.trim() && events.length === 0 && <p className="t-meta mt-4 text-ink-2">In diesem Text stehen keine Termine. Ist es eine Kalenderdatei?</p>}
        {events.length > 0 && (
          <>
            <h3 className="t-title mt-8">{events.length} Termine gefunden</h3>
            <div className="mt-1">
              {events.map((event, index) => (
                <div key={index} className="border-b border-line py-3">
                  <p className="t-body-strong">
                    {event.home ? `gegen ${event.opponent}` : `bei ${event.opponent}`}
                  </p>
                  <p className="t-meta text-ink-2">
                    {formatDateShort(event.start)}, {formatTime(event.start)}, {event.home ? 'Heimspiel' : 'Auswärtsspiel'}
                  </p>
                  {event.venue ? (
                    <p className="t-meta text-ink-2">
                      {event.venue.name}, {event.venue.city}
                    </p>
                  ) : (
                    <button
                      type="button"
                      className="t-meta-strong -mb-2 flex h-11 items-center gap-1 text-accent-pressed"
                      onClick={() => chooseVenue((venue) => setAssigned((prev) => ({ ...prev, [event.location]: venue.id })))}
                    >
                      Halle zuordnen{event.location ? `: ${event.location}` : ''}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {ready.length < events.length && (
              <p className="t-meta mt-3 text-ink-2">Termine ohne Halle werden nicht importiert. Eine Zuordnung gilt für alle Termine am selben Ort.</p>
            )}
          </>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={ready.length === 0}
        onClick={async () => {
          const count = await addFixtures(
            team.id,
            ready.map((e) => ({ opponent: e.opponent, home: e.home, start: e.start.toISOString(), venueId: e.venue!.id })),
          )
          setNotice(count === 1 ? '1 Spiel importiert.' : `${count} Spiele importiert.${count < ready.length ? ' Bereits erfasste wurden übersprungen.' : ''}`)
          back()
        }}
      >
        {ready.length === 1 ? '1 Spiel importieren' : `${ready.length} Spiele importieren`}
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
          const count = await addFixtures(team.id, [
            { opponent: fixture.opponent, home: fixture.home, start: new Date(`${fixture.date}T${fixture.time}`).toISOString(), venueId: fixture.venueId! },
          ])
          setNotice(count ? 'Spiel erfasst.' : 'Zu dieser Zeit ist bereits ein Spiel erfasst.')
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
        <MapPicker onChange={({ lat, lng }) => setVenueForm((f) => ({ ...f, lat, lng }))} />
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

/** Verein suchen, Team anlegen, Teamkollegen einladen, Spielplan erfassen */
export function TeamFlow() {
  const { teamFlow, closeTeamFlow } = useUi()
  if (!teamFlow) return null
  return <Flow key={teamFlow.teamId ?? 'suche'} start={teamFlow.teamId ? { k: 'team', teamId: teamFlow.teamId } : { k: 'search' }} onClose={closeTeamFlow} />
}
