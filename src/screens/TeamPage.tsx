import { CaretRight, Camera, Gear, LinkSimple, Plus, QrCode, ShareNetwork, Star, Trash, UserPlus } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { outcome } from '../domain/reports'
import { isTeamAdmin, leagueTable, rosterOf, rosterProgress, seasonRecord, teamLink, teamMatches } from '../domain/team'
import { SPORT_LABEL, type RosterSpot, type Team } from '../domain/types'
import type { World } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { MatchRow } from '../ui/MatchRow'
import { Screen } from '../ui/Screen'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { Stat } from '../ui/Stat'
import { TeamBadge } from '../ui/TeamBadge'

/** Vereinsfarben zur Auswahl; dunkel genug für weisse Schrift */
const COLORS = ['#0F1B3D', '#9B111E', '#0B5D3B', '#1F4E9C', '#5B2A86', '#C2410C', '#1A1A1A', '#7A5C00']

const title = (team: Team) => [team.name, team.label].filter(Boolean).join(' ')

/** Text, mit dem ein Team-Link geteilt wird */
function shareText(team: Team) {
  return `Wir sind mit ${title(team)} auf Sportwithme. Komm dazu, dann siehst du unsere Spiele, Resultate und wer dabei ist:`
}

async function share(text: string, url: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return ''
    }
  } catch {
    return ''
  }
  const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(
    () => true,
    () => false,
  )
  return copied ? 'Link kopiert.' : url
}

/** QR-Code zum Team-Link, direkt im Browser gezeichnet */
function QrImage({ url }: { url: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (canvas.current) void QRCode.toCanvas(canvas.current, url, { width: 240, margin: 1, color: { dark: '#111111', light: '#ffffff' } })
  }, [url])
  return <canvas ref={canvas} role="img" aria-label="QR-Code zum Team-Link" className="mx-auto block size-60" />
}

/** Team einladen: Fortschritt, Link, QR-Code */
function InviteSheet({ team, open, onClose }: { team: Team; open: boolean; onClose(): void }) {
  const { world } = useAppData()
  const [note, setNote] = useState('')
  const { claimed, total } = rosterProgress(world, team.id)
  const url = teamLink(team)
  return (
    <Sheet open={open} onClose={onClose} label="Team einladen">
      <div className="px-4 pb-8">
        <h2 className="t-display">Team einladen</h2>
        <p className="t-meta mt-1 text-ink-2">
          {total > 1 ? `${claimed} von ${total} dabei. ` : ''}Wer den Link öffnet oder den Code scannt, kommt ins Team.
        </p>
        <div className="mt-6 rounded-md border border-line p-4">
          <QrImage url={url} />
          <p className="t-meta mt-3 break-all text-center text-ink-2">{url.replace(/^https?:\/\//, '')}</p>
        </div>
        <Button variant="primary" className="mt-4" icon={<ShareNetwork size={20} aria-hidden />} onClick={async () => setNote(await share(shareText(team), url))}>
          Link teilen
        </Button>
        {note && (
          <p role="status" className="t-meta mt-3 break-all text-ink-2">
            {note}
          </p>
        )}
      </div>
    </Sheet>
  )
}

/** Ein Platz im Kader: bearbeiten (Admins), Link schicken oder folgen */
function SpotSheet({ team, spot, onClose }: { team: Team; spot: RosterSpot | null; onClose(): void }) {
  const { world, updateSpot, removeSpot, followSpot } = useAppData()
  const { openFriend } = useUi()
  const admin = isTeamAdmin(world, team)
  const member = world.me.teamIds.includes(team.id)
  const [name, setName] = useState('')
  const [number, setNumber] = useState('')
  const [position, setPosition] = useState('')
  const [loaded, setLoaded] = useState<string | null>(null)
  const [note, setNote] = useState('')
  if (spot && loaded !== spot.id) {
    setLoaded(spot.id)
    setName(spot.name)
    setNumber(spot.number !== undefined ? String(spot.number) : '')
    setPosition(spot.position ?? '')
    setNote('')
  }
  if (!spot) return <Sheet open={false} onClose={onClose} label="Kaderplatz">{null}</Sheet>
  const following = world.spotFollows.includes(spot.id)
  const canEdit = admin || spot.userId === world.me.id || (member && !spot.userId)
  const friend = spot.userId ? world.friends.find((u) => u.id === spot.userId) : undefined
  return (
    <Sheet open onClose={onClose} label={spot.name}>
      <div className="px-4 pb-8">
        <h2 className="t-display">{spot.name}</h2>
        <p className="t-meta mt-1 text-ink-2">
          {[spot.number !== undefined ? `#${spot.number}` : '', spot.position, spot.role === 'admin' ? 'Admin' : spot.role === 'coach' ? 'Trainer' : '', spot.userId ? 'dabei' : 'noch nicht dabei']
            .filter(Boolean)
            .join(', ')}
        </p>
        {friend && (
          <Button className="mt-4" onClick={() => { onClose(); openFriend(friend.id) }}>
            Profil ansehen
          </Button>
        )}
        {!spot.userId && (
          <>
            <Button
              variant="primary"
              className="mt-6"
              icon={<LinkSimple size={20} aria-hidden />}
              onClick={async () => setNote(await share(`${spot.name.split(' ')[0]}, dein Platz bei ${title(team)} auf Sportwithme wartet:`, teamLink(team, spot.id)))}
            >
              Link an {spot.name.split(' ')[0]} schicken
            </Button>
            <Button className="mt-2" icon={<Star size={20} weight={following ? 'fill' : 'regular'} aria-hidden />} onClick={() => followSpot(spot.id, !following)}>
              {following ? 'Du folgst' : 'Folgen'}
            </Button>
            <p className="t-meta mt-2 text-ink-2">Wer folgt, wird mit {spot.name.split(' ')[0]} befreundet, sobald der Platz übernommen ist.</p>
          </>
        )}
        {note && (
          <p role="status" className="t-meta mt-3 break-all text-ink-2">
            {note}
          </p>
        )}
        {canEdit && (
          <form
            className="mt-8 border-t border-line pt-6"
            onSubmit={async (e) => {
              e.preventDefault()
              await updateSpot(spot.id, {
                ...(spot.userId ? {} : { name: name.trim() || spot.name }),
                number: number === '' ? null : Number(number),
                position: position.trim() || null,
              })
              onClose()
            }}
          >
            <h3 className="t-title">Bearbeiten</h3>
            {!spot.userId && (
              <label className="mt-4 block">
                <span className="t-meta-strong">Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
              </label>
            )}
            <div className="mt-4 flex gap-3">
              <label className="block w-24">
                <span className="t-meta-strong">Nummer</span>
                <input
                  inputMode="numeric"
                  value={number}
                  onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  className="t-body tabular mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
                />
              </label>
              <label className="block flex-1">
                <span className="t-meta-strong">Position</span>
                <input value={position} onChange={(e) => setPosition(e.target.value)} maxLength={30} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
              </label>
            </div>
            {admin && spot.userId && spot.userId !== world.me.id && (
              <label className="mt-4 flex items-center justify-between gap-3">
                <span className="t-body">Admin</span>
                <input
                  type="checkbox"
                  checked={spot.role === 'admin'}
                  onChange={(e) => updateSpot(spot.id, { role: e.target.checked ? 'admin' : 'player' })}
                  className="size-6 accent-ink"
                />
              </label>
            )}
            <Button type="submit" variant="primary" className="mt-6">
              Speichern
            </Button>
            {(admin || (!spot.userId && member)) && spot.userId !== world.me.id && (
              <Button
                variant="quiet"
                className="mt-2"
                icon={<Trash size={20} aria-hidden />}
                onClick={async () => {
                  if (!window.confirm(`${spot.name} aus dem Kader entfernen?`)) return
                  await removeSpot(spot.id)
                  onClose()
                }}
              >
                Aus dem Kader entfernen
              </Button>
            )}
          </form>
        )}
      </div>
    </Sheet>
  )
}

/** Name, Zusatz, Farbe und Wappen (nur Admins) */
function EditSheet({ team, open, onClose }: { team: Team; open: boolean; onClose(): void }) {
  const { updateTeam } = useAppData()
  const [name, setName] = useState(team.name)
  const [label, setLabel] = useState(team.label ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  async function run(task: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await task()
    } catch (error) {
      setProblem(`Das hat nicht geklappt: ${(error as Error).message}`)
    }
    setBusy(false)
  }
  return (
    <Sheet open={open} onClose={onClose} label="Team bearbeiten">
      <div className="px-4 pb-8">
        <h2 className="t-display">Team bearbeiten</h2>
        <div className="mt-6 flex items-center gap-4">
          <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} size={64} />
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const chosen = e.target.files?.[0]
              e.target.value = ''
              if (chosen) await run(async () => updateTeam(team.id, { crest: await shrinkPhoto(chosen, 256) }))
            }}
          />
          <div className="flex flex-col">
            <button type="button" disabled={busy} onClick={() => file.current?.click()} className="t-body-strong flex h-11 items-center gap-2">
              <Camera size={20} aria-hidden /> {team.crestUrl ? 'Anderes Wappen' : 'Wappen hochladen'}
            </button>
            {team.crestUrl && (
              <button type="button" onClick={() => run(() => updateTeam(team.id, { crest: null }))} className="t-meta h-8 text-left text-ink-2">
                Wappen entfernen
              </button>
            )}
          </div>
        </div>
        <p className="t-meta-strong mt-6">Vereinsfarbe</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Vereinsfarbe">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Farbe ${c}`}
              aria-pressed={team.color === c}
              onClick={() => run(() => updateTeam(team.id, { color: team.color === c ? null : c }))}
              style={{ backgroundColor: c }}
              className={['size-11 rounded-full', team.color === c ? 'ring-2 ring-ink ring-offset-2' : ''].join(' ')}
            />
          ))}
        </div>
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await updateTeam(team.id, { name, label })
              onClose()
            })
          }}
        >
          <label className="block">
            <span className="t-meta-strong">Verein</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          </label>
          <label className="mt-4 block">
            <span className="t-meta-strong">Team, z. B. Herren 2</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          </label>
          {problem && (
            <p role="alert" className="t-meta mt-3 text-accent-pressed">
              {problem}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-6" disabled={busy || !name.trim()}>
            Speichern
          </Button>
        </form>
      </div>
    </Sheet>
  )
}

/** Name in den Kader eintragen */
function AddSpot({ teamId }: { teamId: string }) {
  const { addSpot } = useAppData()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [number, setNumber] = useState('')
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="t-body-strong flex h-12 items-center gap-2 px-4">
        <Plus size={20} aria-hidden /> Name eintragen
      </button>
    )
  return (
    <form
      className="flex items-end gap-2 px-4 py-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        await addSpot(teamId, { name: name.trim(), ...(number ? { number: Number(number) } : {}) })
        setName('')
        setNumber('')
      }}
    >
      <input aria-label="Nummer" placeholder="#" inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 2))} className="t-body tabular h-12 w-14 rounded-md bg-surface px-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-ink" />
      <input aria-label="Name" placeholder="Vor- und Nachname" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="t-body h-12 min-w-0 flex-1 rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
      <Button type="submit" variant="primary" className="w-auto!" disabled={!name.trim()}>
        Eintragen
      </Button>
    </form>
  )
}

/** Inhalt einer Teamseite: Kopf, Bilanz, Einladen, Kader, Spiele, Tabelle, Berichte */
export function TeamBody({ team, world }: { team: Team; world: World }) {
  const { setMyTeam } = useAppData()
  const { openMatch, openTeamFlow } = useUi()
  const [inviting, setInviting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [spotId, setSpotId] = useState<string | null>(null)
  const at = now()
  const league = world.leagues.find((l) => l.id === team.leagueId)
  const member = world.me.teamIds.includes(team.id)
  const admin = isTeamAdmin(world, team)
  const roster = rosterOf(world, team.id)
  const { claimed, total } = rosterProgress(world, team.id)
  const record = seasonRecord(world, team.id, at)
  const { upcoming, played } = teamMatches(world, team.id, at)
  const table = league ? leagueTable(world, league.id, at) : []
  const reports = played.filter((m) => m.reports.some((r) => r.team.id === team.id)).slice(0, 5)
  const spot = roster.find((r) => r.id === spotId) ?? null

  return (
    <>
      <div className="px-4 pt-4" style={team.color ? { borderTop: `8px solid ${team.color}` } : undefined}>
        <div className="flex items-center gap-4">
          <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="t-display text-balance">{title(team)}</h2>
            {league && (
              <p className="t-meta flex items-center gap-1 text-ink-2">
                <SportIcon sport={league.sport} size={16} aria-hidden />
                {league.name.toLowerCase().includes(SPORT_LABEL[league.sport].toLowerCase()) ? league.name : `${SPORT_LABEL[league.sport]}, ${league.name}`}
              </p>
            )}
          </div>
          {admin && (
            <button type="button" aria-label="Team bearbeiten" onClick={() => setEditing(true)} className="grid size-11 shrink-0 place-items-center rounded-full active:bg-surface">
              <Gear size={24} aria-hidden />
            </button>
          )}
        </div>
        {!member && (
          <Button variant="primary" className="mt-4" onClick={() => setMyTeam(team.id, true)}>
            Ich spiele hier
          </Button>
        )}
      </div>

      {record.played > 0 && (
        <dl className="mx-4 mt-6 flex gap-4 border-y border-line py-3">
          <Stat label="Spiele" value={record.played} />
          <Stat label="Siege" value={record.won} />
          <Stat label="Unentsch." value={record.drawn} />
          <Stat label="Niederl." value={record.lost} />
        </dl>
      )}

      {member && (
        <section className="mx-4 mt-6 rounded-md bg-surface p-4">
          <p className="t-body-strong tabular">{total > 1 ? `${claimed} von ${total} dabei` : 'Hol dein Team dazu'}</p>
          {total > 1 && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={claimed} aria-label="Wer schon dabei ist">
              <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round((claimed / total) * 100)}%` }} />
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <Button variant="primary" icon={<QrCode size={20} aria-hidden />} onClick={() => setInviting(true)}>
              Team einladen
            </Button>
          </div>
        </section>
      )}

      <h3 className="t-title mt-8 px-4">Kader</h3>
      <ul className="mt-1">
        {roster.map((r) => {
          const person = r.userId ? (r.userId === world.me.id ? world.me : world.friends.find((u) => u.id === r.userId)) : undefined
          return (
            <li key={r.id}>
              <button type="button" onClick={() => setSpotId(r.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                <span className="t-meta-strong tabular w-7 shrink-0 text-right text-ink-2">{r.number ?? ''}</span>
                {person ? (
                  <Avatar user={person} />
                ) : (
                  <span aria-hidden className="t-caption grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-ink-3 text-ink-2">
                    {r.name
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">{r.userId === world.me.id ? `${r.name} (du)` : r.name}</span>
                  <span className="t-meta block truncate text-ink-2">
                    {[r.position, r.role === 'admin' ? 'Admin' : '', r.userId ? '' : world.spotFollows.includes(r.id) ? 'noch nicht dabei, du folgst' : 'noch nicht dabei'].filter(Boolean).join(', ')}
                  </span>
                </span>
                {!r.userId && <UserPlus size={20} aria-hidden className="shrink-0 text-ink-2" />}
                {r.userId && <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />}
              </button>
            </li>
          )
        })}
      </ul>
      {roster.length === 0 && <p className="t-meta mt-1 px-4 text-ink-2">Noch niemand im Kader.</p>}
      {(member || admin) && <AddSpot teamId={team.id} />}

      {upcoming.length > 0 && (
        <>
          <h3 className="t-title mt-8 px-4">Nächste Spiele</h3>
          {upcoming.slice(0, 3).map((info) => (
            <MatchRow key={info.match.id} info={info} detailed showDate onSelect={() => openMatch(info.match.id)} />
          ))}
        </>
      )}

      {played.some((m) => m.result) && (
        <>
          <h3 className="t-title mt-8 px-4">Resultate</h3>
          <ul className="mt-1">
            {played
              .filter((m) => m.result)
              .slice(0, 5)
              .map((info) => {
                const o = outcome(info, team.id)
                const opponent = info.home.id === team.id ? info.away : info.home
                return (
                  <li key={info.match.id}>
                    <button type="button" onClick={() => openMatch(info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                      <span
                        aria-label={o === 'win' ? 'Sieg' : o === 'loss' ? 'Niederlage' : 'Unentschieden'}
                        className={['t-meta-strong grid size-7 shrink-0 place-items-center rounded-sm text-paper', o === 'win' ? 'bg-win' : o === 'loss' ? 'bg-loss' : 'bg-draw'].join(' ')}
                      >
                        {o === 'win' ? 'S' : o === 'loss' ? 'N' : 'U'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-body-strong block truncate">{info.home.id === team.id ? `gegen ${opponent.name}` : `bei ${opponent.name}`}</span>
                        <span className="t-meta block text-ink-2">{formatDateShort(info.start)}</span>
                      </span>
                      <span className="t-title tabular">
                        {info.result!.home}:{info.result!.away}
                      </span>
                    </button>
                  </li>
                )
              })}
          </ul>
        </>
      )}

      {table.length >= 2 && table.some((r) => r.team.id === team.id) && (
        <>
          <h3 className="t-title mt-8 px-4">Tabelle</h3>
          <p className="t-meta px-4 text-ink-2">Aus den Resultaten, die in Sportwithme erfasst sind</p>
          <table className="mt-2 w-full">
            <thead>
              <tr className="t-caption text-ink-2">
                <th className="w-8 py-1 pl-4 text-left font-normal">#</th>
                <th className="py-1 text-left font-normal">Team</th>
                <th className="w-8 py-1 text-right font-normal">Sp</th>
                <th className="w-12 py-1 text-right font-normal">Tore</th>
                <th className="w-10 py-1 pr-4 text-right font-normal">Pkt</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row, i) => (
                <tr key={row.team.id} className={['t-meta tabular border-t border-line', row.team.id === team.id ? 'font-semibold' : ''].join(' ')}>
                  <td className="py-2 pl-4">{i + 1}</td>
                  <td className="max-w-0 truncate py-2">{row.team.name}</td>
                  <td className="py-2 text-right">{row.played}</td>
                  <td className="py-2 text-right">
                    {row.goalsFor}:{row.goalsAgainst}
                  </td>
                  <td className="py-2 pr-4 text-right">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {reports.length > 0 && (
        <>
          <h3 className="t-title mt-8 px-4">Aus dem Team</h3>
          <ul className="mt-1">
            {reports.map((info) => (
              <li key={info.match.id}>
                <button type="button" onClick={() => openMatch(info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                  <Avatar user={info.reports[0].user} />
                  <span className="min-w-0 flex-1">
                    <span className="t-body-strong block truncate">
                      {info.reports.map((r) => (r.user.id === world.me.id ? 'Du' : r.user.name.split(' ')[0])).join(', ')}
                    </span>
                    <span className="t-meta block truncate text-ink-2">
                      {info.home.name} gegen {info.away.name}, {formatDateShort(info.start)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {member && (
        <div className="mt-8 flex flex-col gap-2 px-4">
          <Button onClick={() => openTeamFlow({ teamId: team.id })}>Spielplan verwalten</Button>
          <Button
            variant="quiet"
            onClick={async () => {
              if (window.confirm(`${title(team)} verlassen?`)) await setMyTeam(team.id, false)
            }}
          >
            Team verlassen
          </Button>
        </div>
      )}
      <div className="h-8" />

      <InviteSheet team={team} open={inviting} onClose={() => setInviting(false)} />
      <SpotSheet team={team} spot={spot} onClose={() => setSpotId(null)} />
      {admin && <EditSheet key={`${team.id}-${team.name}-${team.label}`} team={team} open={editing} onClose={() => setEditing(false)} />}
    </>
  )
}

/** Tab «Team»: mein Team, mit Wechsel bei mehreren */
export function TeamTab() {
  const { world } = useAppData()
  const { openTeamFlow } = useUi()
  const [teamId, setTeamId] = useState<string | null>(null)
  const team = world.myTeams.find((t) => t.id === teamId) ?? world.myTeams[0]
  return (
    <Screen
      title="Team"
      action={
        <button type="button" aria-label="Team suchen oder hinzufügen" onClick={() => openTeamFlow({ teamId: null })} className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface">
          <Plus size={24} aria-hidden />
        </button>
      }
    >
      {world.myTeams.length > 1 && (
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Team wählen">
          {world.myTeams.map((t) => (
            <Chip key={t.id} active={t.id === team?.id} onToggle={() => setTeamId(t.id)}>
              {title(t)}
            </Chip>
          ))}
        </div>
      )}
      {team ? (
        <TeamBody key={team.id} team={team} world={world} />
      ) : (
        <div className="mt-6 px-4">
          <p className="t-body">Füge dein Team hinzu. Dann siehst du hier Kader, Spiele, Resultate und wer schon dabei ist.</p>
          <Button variant="primary" className="mt-4" onClick={() => openTeamFlow({ teamId: null })}>
            Team hinzufügen
          </Button>
        </div>
      )}
    </Screen>
  )
}

/** Teamseite über einem anderen Screen, z. B. aus einem Spiel oder über /team/:id */
export function TeamSheet() {
  const { world } = useAppData()
  const { teamPageId, closeTeam } = useUi()
  const team = teamPageId ? world.teams.find((t) => t.id === teamPageId) : undefined
  if (!team) return null
  return (
    <Sheet open onClose={closeTeam} label={title(team)}>
      <div className="-mt-4">
        <TeamBody team={team} world={world} />
      </div>
    </Sheet>
  )
}
