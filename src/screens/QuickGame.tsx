import { problemOf } from '../domain/rules'
import { Camera, CaretDown, CaretUp, Trash } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { account } from '../data'
import { now } from '../domain/clock'
import { addDays } from '../domain/dates'
import { CalendarError } from '../domain/calendarLink'
import { normalize } from '../domain/ics'
import { shrinkPhoto } from '../domain/photo'
import { findOpenPlace, located, OPEN_PLACE, placeLabel, playedStart } from '../domain/place'
import { REPORT_STATS } from '../domain/reports'
import { leagueName, SPORT_LABEL, type MatchKind, type Sport, type Team, type Venue } from '../domain/types'
import { useAppData } from '../state/AppData'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { showToast } from '../ui/Feedback'
import { Field } from '../ui/Field'
import { SportIcon } from '../ui/SportIcon'
import { Stepper } from '../ui/Stepper'

const KINDS: [MatchKind, string][] = [
  ['league', 'Meisterschaft'],
  ['cup', 'Cup'],
  ['friendly', 'Freundschaftsspiel'],
  ['tournament', 'Turnier'],
  ['pickup', 'Plauschspiel'],
]
const SPORTS = Object.keys(SPORT_LABEL) as Sport[]
const NEW = 'neu'
const NOTE_MAX = 140
/** Zuletzt gewählte Sportart, für das nächste Spiel ohne Team */
const LAST_SPORT = 'sportwithme:last-sport'

function isoDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function teamTitle(team: Team) {
  return [team.name, team.label].filter(Boolean).join(' ')
}

/** Grosses Zahlenfeld für eine Seite des Resultats */
function Score({ label, name, value, onChange }: { label: string; name: string; value: string; onChange(value: string): void }) {
  return (
    <label className="min-w-0 flex-1">
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        value={value}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
        className="t-display tabular block h-16 w-full rounded-md bg-surface text-center outline-none placeholder:text-ink-3 focus:inset-ring-2 focus:inset-ring-ink"
      />
      <span className="t-meta mt-1 block truncate text-center text-ink-2">{name}</span>
    </label>
  )
}

/**
 * Ein Spiel in einem Schritt erfassen, ohne dass es vorher im Spielplan steht.
 * Gespielt: Gegner, Resultat und eigene Tore, alles Weitere ist aufklappbar.
 * Kommend: Gegner, Datum, Zeit und Ort, damit die Crew vorbeikommen kann.
 * Geht ohne Team: der Name wird als Gast-Team gemerkt.
 */
export function QuickGame({
  mode,
  onPosted,
  onAnnounced,
  onFindTeam,
  lockTeamId,
  hideIntro = false,
}: {
  mode: 'played' | 'upcoming'
  onPosted?(matchId: string, stats: Record<string, number>, queued: boolean): void
  onAnnounced?(matchId: string): void
  /** Zur Teamsuche, für alle ohne Team mit Spielplan */
  onFindTeam?(): void
  /** Team steht schon fest (Einstieg): die Teamwahl fällt weg */
  lockTeamId?: string
  /** Ohne den einleitenden Satz, wenn der Screen ihn selbst mitbringt */
  hideIntro?: boolean
}) {
  const { world, createMatch, createVenue, saveReport, setMyTeam, setPlaying } = useAppData()
  const played = mode === 'played'
  const leagueOf = (team: Team) => world.leagues.find((l) => l.id === team.leagueId)
  // Zur Wahl stehen nur meine festen Teams. Namen früherer Einzelspiele
  // schlägt das Textfeld vor, sie sind keine Teams.
  const joined = world.me.teamIds.flatMap((id) => world.teams.find((t) => t.id === id) ?? [])
  // Kommende Spiele eines Teams mit Kalender stehen schon im Spielplan
  const mine = joined.filter((t) => !t.guest && (played || !t.calendarUrl))
  const fromCalendar = played ? [] : joined.filter((t) => t.calendarUrl)
  const earlier = joined.filter((t) => t.guest)

  const [teamId, setTeamId] = useState<string>(lockTeamId ?? mine[0]?.id ?? NEW)
  const team = (lockTeamId ? joined : mine).find((t) => t.id === teamId)
  const locked = Boolean(lockTeamId && team)
  const other = !team
  const [newSport, setNewSport] = useState<Sport>(() => (localStorage.getItem(LAST_SPORT) as Sport | null) ?? 'fussball')
  const sport: Sport = (team && leagueOf(team)?.sport) || newSport
  const defs = REPORT_STATS[sport]
  const [teamName, setTeamName] = useState('')
  const [opponent, setOpponent] = useState('')
  const [us, setUs] = useState('')
  const [them, setThem] = useState('')
  const [stats, setStats] = useState<Record<string, number>>({})
  const today = isoDay(now())
  const yesterday = isoDay(addDays(now(), -1))
  const [date, setDate] = useState(today)
  const [pickDate, setPickDate] = useState(false)
  const [time, setTime] = useState('')
  const [venueText, setVenueText] = useState('')
  const [venue, setVenue] = useState<Venue | null>(null)
  const [home, setHome] = useState(true)
  const [kindChoice, setKindChoice] = useState<MatchKind | null>(null)
  // Mit dem eigenen Team ist es meist ein Meisterschaftsspiel, sonst ein Plauschspiel
  const kind = kindChoice ?? (team && !team.guest ? 'league' : 'pickup')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<string | undefined>()
  const [more, setMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  // Angelegtes Spiel merken: ein zweiter Versuch legt es nicht doppelt an
  const created = useRef<string | null>(null)

  const words = normalize(teamName).split(' ').filter(Boolean)
  const known =
    other && teamName.trim().length >= 2
      ? world.teams
          .filter((t) => !t.guest && !(t.opponent && !t.calendarUrl) && (played || !t.calendarUrl) && !world.me.teamIds.includes(t.id))
          .filter((t) => words.every((w) => normalize(teamTitle(t)).includes(w)))
          .slice(0, 3)
      : []

  const q = venueText.trim().toLowerCase()
  const places =
    q.length >= 2 && !venue
      ? located(world.venues)
          .filter((v) => v.name.toLowerCase().includes(q) || v.city.toLowerCase().includes(q))
          .slice(0, 4)
      : []

  const ownName = team ? teamTitle(team) : teamName.trim()
  const missing = [
    other && teamName.trim().length < 2 ? 'dein Team' : '',
    opponent.trim().length < 2 ? 'der Gegner' : '',
    played && (us === '' || them === '') ? 'das Resultat' : '',
    !played && !time ? 'die Zeit' : '',
  ].filter(Boolean)
  // Ankündigen geht nur für Spiele, die noch kommen
  const past = !played && time !== '' && new Date(`${date}T${time}`).getTime() <= now().getTime()

  /** Gewählte Halle, Heimhalle bei Heimspielen ohne Angabe, sonst ein Ort ohne Standort */
  async function resolveVenue(): Promise<string> {
    if (venue) return venue.id
    const text = venueText.trim()
    if (!text && home && team?.venueId) return team.venueId
    const name = text || OPEN_PLACE
    const same = findOpenPlace(world.venues, name)
    if (same) return same.id
    // Die Datenbank verlangt Koordinaten; für Orte ohne Standort werden sie nie gezeigt
    const base = world.venues.find((v) => v.id === (team?.venueId ?? world.myTeams[0]?.venueId))
    const place = await createVenue({
      name,
      city: '',
      canton: base?.canton ?? 'ZH',
      kind: base?.kind ?? 'halle',
      lat: base?.lat ?? 47.37,
      lng: base?.lng ?? 8.54,
      approx: true,
    })
    return place.id
  }

  async function save() {
    setSaving(true)
    setProblem('')
    try {
      let id = created.current
      if (!id) {
        const start = played ? playedStart(date, time, now()) : new Date(`${date}T${time}`)
        id = await createMatch({
          ...(team ? { teamId: team.id } : { newTeam: { name: teamName.trim(), sport } }),
          opponent: opponent.trim(),
          start: start.toISOString(),
          venueId: await resolveVenue(),
          kind,
          home,
        })
        created.current = id
        if (other) localStorage.setItem(LAST_SPORT, sport)
      }
      if (played) {
        const mineGoals = Number(us)
        const theirGoals = Number(them)
        const values = Object.fromEntries(defs.map((def) => [def.key, stats[def.key] ?? 0]))
        const text = note.trim()
        await saveReport(id, {
          stats: values,
          ...(text ? { note: text } : {}),
          ...(photo ? { photo } : {}),
          result: home ? { home: mineGoals, away: theirGoals } : { home: theirGoals, away: mineGoals },
        })
        onPosted?.(id, values, Boolean(account) && !navigator.onLine)
      } else {
        await setPlaying(id, team?.id ?? null, true)
        onAnnounced?.(id)
      }
    } catch (error) {
      setProblem(error instanceof CalendarError ? error.message : problemOf(error, 'Das Spiel liess sich nicht speichern. Prüfe die Verbindung und versuch es nochmals.'))
      setSaving(false)
    }
  }

  const stat = (def: (typeof defs)[number], label: string) => (
    <li key={def.key} className="flex min-h-16 items-center justify-between gap-4 py-2">
      <span className="t-body">{label}</span>
      <Stepper
        label={label}
        value={stats[def.key] ?? 0}
        step={def.step}
        min={def.min}
        // Eigene Tore höchstens so viele, wie das Team geschossen hat
        max={def.key === 'goals' && us !== '' ? Math.max(Number(us), stats.goals ?? 0) : undefined}
        onChange={(value) => setStats((prev) => ({ ...prev, [def.key]: value }))}
      />
    </li>
  )

  const placeField = (
    <>
      <Field
        label={played ? 'Ort (freiwillig)' : 'Ort'}
        placeholder={played ? 'Halle oder Platz' : 'Halle oder Platz, falls schon bekannt'}
        value={venue ? placeLabel(venue) : venueText}
        onChange={(e) => {
          setVenue(null)
          setVenueText(e.target.value)
        }}
      />
      {places.length > 0 && (
        <ul className="mt-1 border-y border-line">
          {places.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => setVenue(v)} className="flex min-h-11 w-full flex-col justify-center py-1 text-left active:bg-surface">
                <span className="t-body">{v.name}</span>
                <span className="t-meta text-ink-2">{v.city}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )

  const sides = (
    <div className="mt-4 flex gap-2">
      <Chip active={home} onToggle={() => setHome(true)}>
        Heimspiel
      </Chip>
      <Chip active={!home} onToggle={() => setHome(false)}>
        Auswärts
      </Chip>
    </div>
  )

  return (
    <>
      {!hideIntro && (
        <p className="t-meta mt-1 text-ink-2">
          {played ? 'Resultat und deine Tore genügen. Deine Freunde sehen es im Feed, und es zählt für deine Saison.' : 'Deine Freunde sehen, wann du spielst, und können vorbeikommen.'}
        </p>
      )}

      {!locked && (
        <>
          {fromCalendar.length > 0 && (
            <p className="t-meta mt-3 text-ink-2">Die Spiele von {fromCalendar.map(teamTitle).join(' und ')} kommen aus dem Kalender. Hier kündigst du an, was dort nicht steht, zum Beispiel ein Plauschspiel.</p>
          )}
          <p className="t-body-strong mt-6">Dein Team</p>
          {mine.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {mine.map((t) => (
                <Chip key={t.id} active={teamId === t.id} onToggle={() => setTeamId(t.id)}>
                  <SportIcon sport={leagueOf(t)?.sport ?? 'unihockey'} size={18} aria-hidden className="-ml-1 mr-2" />
                  {teamTitle(t)}
                </Chip>
              ))}
              <Chip active={other} onToggle={() => setTeamId(NEW)}>
                Anderes Team
              </Chip>
            </div>
          )}
          {other && (
            <>
              <label className={mine.length > 0 ? 'mt-4 block' : 'mt-2 block'}>
                <span className="sr-only">Name deines Teams</span>
                <input
                  className="t-body block h-13 w-full rounded-md bg-surface px-4 text-ink outline-none placeholder:text-ink-3 focus:inset-ring-2 focus:inset-ring-ink"
                  placeholder="z. B. FC Seen Senioren oder Team Bühler"
                  list="einzelspiel-namen"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                />
              </label>
              <datalist id="einzelspiel-namen">
                {earlier
                  .filter((t) => leagueOf(t)?.sport === newSport)
                  .map((t) => (
                    <option key={t.id} value={t.name} />
                  ))}
              </datalist>
              {mine.length > 0 && <p className="t-meta mt-2 text-ink-2">Zählt als einzelnes Spiel. Deine Teamliste bleibt, wie sie ist.</p>}
              {known.length > 0 && (
                <ul className="mt-1 border-y border-line">
                  {known.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          try {
                            await setMyTeam(t.id, true)
                            setTeamId(t.id)
                            setTeamName('')
                            showToast(`Du spielst jetzt bei ${teamTitle(t)}.`)
                          } catch {
                            setProblem('Das hat nicht geklappt. Versuch es nochmals.')
                          }
                        }}
                        className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-surface"
                      >
                        <SportIcon sport={leagueOf(t)?.sport ?? 'unihockey'} size={24} aria-hidden className="shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="t-body-strong block truncate">{teamTitle(t)}</span>
                          <span className="t-meta block truncate text-ink-2">{[SPORT_LABEL[leagueOf(t)?.sport ?? 'unihockey'], leagueName(leagueOf(t))].filter(Boolean).join(', ')}</span>
                        </span>
                        <span className="t-meta-strong shrink-0">Hier spiele ich</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Sportart">
                {SPORTS.map((s) => (
                  <Chip key={s} active={sport === s} onToggle={() => setNewSport(s)}>
                    <SportIcon sport={s} size={18} aria-hidden className="-ml-1 mr-2" />
                    {SPORT_LABEL[s]}
                  </Chip>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <Field label="Gegner" placeholder="z. B. Team Migros Wil" value={opponent} onChange={(e) => setOpponent(e.target.value)} />

      {played ? (
        <>
          <p className="t-body-strong mt-6">Resultat</p>
          <div className="mt-2 flex items-start gap-3">
            <Score label={`Tore ${ownName || 'dein Team'}`} name={ownName || 'Dein Team'} value={us} onChange={setUs} />
            <span aria-hidden className="t-display flex h-16 items-center">
              :
            </span>
            <Score label={`Tore ${opponent.trim() || 'Gegner'}`} name={opponent.trim() || 'Gegner'} value={them} onChange={setThem} />
          </div>
          <ul className="mt-4 border-t border-line">{stat(defs[0], `Deine ${defs[0].label}`)}</ul>

          <div className="flex flex-wrap gap-2 border-t border-line pt-4" role="group" aria-label="Wann">
            <Chip
              active={!pickDate && date === today}
              onToggle={() => {
                setPickDate(false)
                setDate(today)
              }}
            >
              Heute
            </Chip>
            <Chip
              active={!pickDate && date === yesterday}
              onToggle={() => {
                setPickDate(false)
                setDate(yesterday)
              }}
            >
              Gestern
            </Chip>
            <Chip active={pickDate} onToggle={() => setPickDate(true)}>
              Anderes Datum
            </Chip>
          </div>
          {pickDate && <Field label="Datum" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />}
        </>
      ) : (
        <>
          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <Field label="Datum" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value || today)} />
            </div>
            <div className="w-32">
              <Field label="Anspielzeit" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          {placeField}
        </>
      )}

      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="mt-4 flex min-h-14 w-full items-center gap-3 border-y border-line py-2 text-left active:bg-surface"
      >
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block">Mehr angeben</span>
          <span className="t-meta block text-ink-2">{played ? 'Ort, Foto, Notiz, weitere Werte' : 'Heim oder auswärts, Art des Spiels'}</span>
        </span>
        {more ? <CaretUp size={20} aria-hidden className="shrink-0 text-ink-3" /> : <CaretDown size={20} aria-hidden className="shrink-0 text-ink-3" />}
      </button>

      {more && (
        <>
          {played && (
            <>
              {placeField}
              <Field label="Anspielzeit (freiwillig)" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </>
          )}
          {sides}
          {played && defs.length > 1 && <ul className="mt-4 divide-y divide-line border-y border-line">{defs.slice(1).map((def) => stat(def, def.label))}</ul>}

          {played && (
            <>
              <input
                ref={file}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const chosen = e.target.files?.[0]
                  e.target.value = ''
                  if (!chosen) return
                  try {
                    setPhoto(await shrinkPhoto(chosen))
                    setProblem('')
                  } catch {
                    setProblem('Dieses Bild lässt sich nicht lesen. Wähle ein anderes Foto.')
                  }
                }}
              />
              {photo && <img src={photo} alt="Dein Foto zum Spiel" className="-mx-4 mt-4 block aspect-[4/3] w-[calc(100%+32px)] max-w-none bg-surface object-cover" />}
              <div className="mt-4 flex gap-2">
                <Button icon={<Camera size={20} aria-hidden />} onClick={() => file.current?.click()}>
                  {photo ? 'Anderes Foto' : 'Foto hinzufügen'}
                </Button>
                {photo && (
                  <Button icon={<Trash size={20} aria-hidden />} onClick={() => setPhoto(undefined)}>
                    Entfernen
                  </Button>
                )}
              </div>
              <label className="mt-4 block">
                <span className="t-meta flex justify-between text-ink-2">
                  Ein Satz dazu
                  <span className="tabular">
                    {note.length} von {NOTE_MAX}
                  </span>
                </span>
                <textarea
                  value={note}
                  maxLength={NOTE_MAX}
                  rows={2}
                  onChange={(e) => setNote(e.target.value)}
                  className="t-body mt-1 block w-full resize-none rounded-md bg-surface px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
                />
              </label>
            </>
          )}

          <p className="t-meta mt-4 text-ink-2">Art des Spiels</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {KINDS.map(([id, label]) => (
              <Chip key={id} active={kind === id} onToggle={() => setKindChoice(id)}>
                {label}
              </Chip>
            ))}
          </div>
        </>
      )}

      <Button variant="primary" className="mt-6" disabled={missing.length > 0 || past || saving} onClick={save}>
        {saving ? 'Wird gespeichert …' : played ? 'Posten' : 'Ankündigen'}
      </Button>
      {missing.length > 0 && <p className="t-meta mt-2 text-ink-2">Es fehlt noch: {missing.join(', ')}.</p>}
      {past && <p className="t-meta mt-2 text-ink-2">Diese Zeit ist schon vorbei. Ein gespieltes Spiel postest du über «Spiel posten».</p>}
      {problem && (
        <p role="alert" className="t-meta mt-2 text-fan-text">
          {problem}
        </p>
      )}

      {onFindTeam && world.myTeams.length === 0 && (
        <div className="mt-8 border-t border-line pt-4">
          <p className="t-meta text-ink-2">Spielst du in einem Verein? Mit dem Spielplan deines Teams tippst du nach dem Spiel nur noch das Resultat.</p>
          <button type="button" onClick={onFindTeam} className="t-body-strong flex h-11 items-center active:opacity-60">
            Team suchen
          </button>
        </div>
      )}
    </>
  )
}
