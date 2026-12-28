import { problemOf } from '../domain/rules'
import { myBadges } from '../domain/badges'
import { ArrowLeft, Camera, CaretRight, Check, Plus, Trash } from '@phosphor-icons/react'
import { ArtGlyph, Murmel, type ArtIcon } from '../ui/Art'
import { useRef, useState, type ReactNode } from 'react'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { isOver, pendingReport } from '../domain/reports'
import { readSkipped } from '../domain/skipped'
import type { MatchInfo } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { Switch } from '../ui/Switch'
import { showToast } from '../ui/Feedback'
import { contestById } from '../domain/contests'
import { openContest } from '../domain/starts'
import { useContestForm } from './ContestForm'
import { Celebration } from './Celebration'
import { QuickGame } from './QuickGame'

const NOTE_MAX = 140
const HOUR = 3_600_000
/** Als Fan postet man ab einer Stunde vor Anpfiff bis drei Stunden danach */
const BEFORE = 1 * HOUR
const AFTER = 3 * HOUR
const OWN_DAYS = 14

type Step =
  | { k: 'choose' }
  | { k: 'played' }
  | { k: 'quick' }
  | { k: 'announce' }
  | { k: 'upcoming' }
  | { k: 'fan' }
  | { k: 'contest' }
  | { k: 'plan' }
  | { k: 'cheered'; result: string }
  | { k: 'post'; matchId: string }
  | { k: 'done'; matchId: string; stats: Record<string, number>; queued: boolean }

function Choice({ icon, title, meta, onClick }: { icon: ReactNode; title: string; meta: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-20 w-full items-center gap-4 border-b border-line py-3 text-left active:bg-surface">
      <span className="grid size-12 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="t-title block">{title}</span>
        <span className="t-meta block text-ink-2">{meta}</span>
      </span>
      <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
    </button>
  )
}

/** Gegner aus meiner Sicht */
function opponent(world: { myTeams: { id: string }[] }, m: MatchInfo) {
  return world.myTeams.some((t) => t.id === m.home.id) ? m.away : m.home
}

/** Das Wichtigste gerade jetzt, gross zuoberst im Plus */
function Moment({ eyebrow, title, meta, action, active, onClick }: { eyebrow: string; title: string; meta: string; action: string; active?: boolean; onClick(): void }) {
  return (
    <section className="-mx-4 mt-2 bg-ink px-4 py-5 text-paper on-dark">
      <p className="t-meta-strong text-paper/80">{eyebrow}</p>
      <p className="t-display mt-1">{title}</p>
      <p className="t-meta mt-1 truncate text-paper/80">{meta}</p>
      <Button variant={active ? 'secondary' : 'gold'} className="mt-4" icon={active ? <Check size={20} weight="bold" aria-hidden /> : undefined} onClick={onClick}>
        {action}
      </Button>
    </section>
  )
}

/** Kleinere Zeile unter dem Moment */
function SmallChoice({ icon, title, onClick }: { icon: ReactNode; title: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left active:bg-surface">
      <span className="grid size-8 shrink-0 place-items-center text-ink-2">{icon}</span>
      <span className="t-body-strong min-w-0 flex-1">{title}</span>
      <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
    </button>
  )
}

function MatchChoice({ info, meta, onClick }: { info: MatchInfo; meta: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-left active:bg-surface">
      <SportIcon sport={info.sport} size={24} aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="t-body-strong line-clamp-2 block">
          {info.home.name} gegen {info.away.name}
        </span>
        <span className="t-meta block truncate text-ink-2">{meta}</span>
      </span>
      <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
    </button>
  )
}

function Flow({ start, contestId, result, onClose }: { start: Step; contestId?: string; result?: string; onClose(): void }) {
  const { world, checkIn, setPlaying } = useAppData()
  const { openMatch, openReport, openShare, openTeamFlow, showReward, editContest, simulateLocation, setSimulateLocation } = useUi()
  const [steps, setSteps] = useState<Step[]>([start])
  const step = steps[steps.length - 1]
  const go = (next: Step) => setSteps((prev) => [...prev, next])
  const back = () => setSteps((prev) => prev.slice(0, -1))
  const [editing] = useState(() => (contestId ? contestById(world, contestId) : null))
  const contest = useContestForm(editing, step.k === 'plan', result, (posted) => {
    // Neues Resultat, auch nach einer Ankündigung: kurz feiern
    if (posted && !editing?.result) return setSteps([{ k: 'cheered', result: posted }])
    onClose()
    showToast(posted || editing ? 'Gespeichert.' : 'Angekündigt. Deine Freunde können dich jetzt anfeuern.')
    if (!editing) window.location.hash = '#/crew'
  })
  const at = now()

  const info = step.k === 'post' ? world.matchById.get(step.matchId) : undefined
  const mine = info ? world.standings.get(world.me.id)?.checkIns.find((c) => c.checkIn.matchId === info.match.id)?.checkIn : undefined
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<string | undefined>()
  const [loaded, setLoaded] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  // Beim Öffnen eines Spiels den bestehenden Post übernehmen
  if (info && loaded !== info.match.id) {
    setLoaded(info.match.id)
    setNote(mine?.note ?? '')
    setPhoto(mine?.photo)
  }

  let title = ''
  let body: ReactNode = null
  let footer: ReactNode = null

  const teamOf = (m: MatchInfo) => world.myTeams.find((t) => t.id === m.home.id || t.id === m.away.id)?.id ?? null
  const dayEnd = new Date(at)
  dayEnd.setHours(23, 59, 59, 999)
  const upcomingOwn = world.matches
    .filter((m) => m.ownMatch && !isOver(m, at) && !(m.start <= at && m.myReport))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  const todays = upcomingOwn.filter((m) => m.start <= dayEnd)
  const nextOwn = upcomingOwn.find((m) => m.start > at)
  // Angepfiffene eigene Spiele der letzten zwei Wochen ohne Resultat, neueste zuerst
  const openOwn = world.matches
    .filter((m) => m.ownMatch && !m.myReport && m.start <= at && at.getTime() - m.start.getTime() < OWN_DAYS * 24 * HOUR)
    .sort((a, b) => b.start.getTime() - a.start.getTime())

  const hasOpen = openOwn.length > 0
  const findTeam = () => {
    onClose()
    openTeamFlow({ teamId: null })
  }

  if (step.k === 'choose') {
    title = 'Posten'
    const pending = pendingReport(world, at, readSkipped())
    const today = todays[0]
    let moment: ReactNode = null
    if (today && today.start <= at && !today.myReport) {
      // Das Spiel läuft oder ist eben fertig: Resultat schon posten
      moment = (
        <Moment
          eyebrow={`Seit ${formatTime(today.start)}`}
          title={`Gegen ${opponent(world, today).name}`}
          meta="Abgepfiffen? Resultat, Tore, ein Foto."
          action="Resultat posten"
          onClick={() => {
            onClose()
            openReport(today.match.id)
          }}
        />
      )
    } else if (pending) {
      moment = (
        <Moment
          eyebrow={`Gespielt, ${formatDateShort(pending.start)}`}
          title={`Gegen ${opponent(world, pending).name}`}
          meta={pending.result ? `Endstand ${pending.result.home}:${pending.result.away}. Deine Tore, ein Foto.` : 'Wie ist es ausgegangen? Resultat, Tore, ein Foto.'}
          action={pending.result ? 'Selbst posten' : 'Resultat posten'}
          onClick={() => {
            onClose()
            openReport(pending.match.id)
          }}
        />
      )
    } else if (nextOwn) {
      const isToday = nextOwn.start <= dayEnd
      moment = (
        <Moment
          eyebrow={isToday ? `Heute, ${formatTime(nextOwn.start)}` : `Nächstes Spiel: ${formatDateShort(nextOwn.start)}, ${formatTime(nextOwn.start)}`}
          title={`Gegen ${opponent(world, nextOwn).name}`}
          meta={nextOwn.venue.name}
          action={nextOwn.iPlay ? 'Angekündigt' : 'Ankündigen'}
          active={nextOwn.iPlay}
          onClick={() => setPlaying(nextOwn.match.id, teamOf(nextOwn), !nextOwn.iPlay)}
        />
      )
    }
    const missing = openContest(world, at)
    if (!moment && missing)
      moment = (
        <Moment
          eyebrow={`${missing.sport}, ${formatDateShort(missing.day)}`}
          title={missing.event}
          meta="Wie lief es? Dein Resultat, ein Foto."
          action="Resultat posten"
          onClick={() => editContest(missing.id)}
        />
      )
    // Immer dieselben fünf Wege, mit oder ohne Team
    const ways: { icon: ArtIcon; title: string; meta: string; to: Step }[] = [
      { icon: 'pokal', title: 'Spiel posten', meta: 'Gespielt? Resultat, deine Tore, ein Foto', to: { k: 'played' } },
      { icon: 'medaille', title: 'Wettkampf posten', meta: 'Schwingen, Leichtathletik, Turnen und mehr: dein Resultat, ein Foto', to: { k: 'contest' } },
      { icon: 'megafon', title: 'Spiel ankündigen', meta: 'Deine Freunde sehen, wann du spielst, und können vorbeikommen', to: { k: 'announce' } },
      { icon: 'kalender', title: 'Wettkampf ankündigen', meta: 'Sag, wann du startest, dann feuern dich deine Freunde an', to: { k: 'plan' } },
      { icon: 'fernglas', title: 'Ich schaue zu', meta: 'Einchecken, Foto vom Spiel, ein Satz dazu', to: { k: 'fan' } },
    ]
    body = (
      <>
        {moment}
        <div className="mt-4">
          {ways.map(({ icon, title: name, meta, to }) =>
            moment ? (
              <SmallChoice key={name} icon={<ArtGlyph name={icon} size={32} />} title={name} onClick={() => go(to)} />
            ) : (
              <Choice key={name} icon={<ArtGlyph name={icon} size={44} />} title={name} meta={meta} onClick={() => go(to)} />
            ),
          )}
        </div>
      </>
    )
  }

  // Gespielt: zuerst die Spiele aus dem Spielplan ohne Resultat, sonst gleich das Formular
  if (step.k === 'played' && hasOpen) {
    title = 'Spiel posten'
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">Aus deinem Spielplan, noch ohne Resultat.</p>
        <div className="mt-2">
          {openOwn.slice(0, 5).map((m) => (
            <MatchChoice
              key={m.match.id}
              info={m}
              meta={`${formatDateShort(m.start)}, ${m.venue.name}`}
              onClick={() => {
                onClose()
                openReport(m.match.id)
              }}
            />
          ))}
        </div>
        <Choice icon={<Plus size={28} aria-hidden />} title="Anderes Spiel" meta="Plauschspiel, Firmenliga, Turnier oder ein Spiel, das im Spielplan fehlt" onClick={() => go({ k: 'quick' })} />
      </>
    )
  }

  if (step.k === 'quick' || (step.k === 'played' && !hasOpen)) {
    title = 'Spiel posten'
    body = <QuickGame mode="played" onFindTeam={findTeam} onPosted={(matchId, stats, queued) => setSteps([{ k: 'done', matchId, stats, queued }])} />
  }

  // Kommend: Spiele aus dem Spielplan mit einem Tipp ankündigen, sonst das Formular
  if (step.k === 'announce' && upcomingOwn.length > 0) {
    title = 'Spiel ankündigen'
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">Deine Freunde sehen, wann du spielst, und können vorbeikommen.</p>
        <div className="mt-2">
          {upcomingOwn.slice(0, 5).map((m) => (
            <button
              key={m.match.id}
              type="button"
              aria-pressed={m.iPlay}
              onClick={() => setPlaying(m.match.id, teamOf(m), !m.iPlay)}
              className="flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-left active:bg-surface"
            >
              <SportIcon sport={m.sport} size={24} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong line-clamp-2 block">Gegen {opponent(world, m).name}</span>
                <span className="t-meta block truncate text-ink-2">
                  {m.start <= dayEnd ? 'Heute' : formatDateShort(m.start)}, {formatTime(m.start)}, {m.venue.name}
                </span>
              </span>
              <span className={['t-meta-strong flex h-9 shrink-0 items-center gap-1 rounded-full px-3', m.iPlay ? 'bg-ink text-paper' : 'bg-surface'].join(' ')}>
                {m.iPlay && <Check size={16} weight="bold" aria-hidden />}
                {m.iPlay ? 'Angekündigt' : 'Ankündigen'}
              </span>
            </button>
          ))}
        </div>
        <Choice icon={<Plus size={28} aria-hidden />} title="Anderes Spiel" meta="Ein Spiel, das nicht im Spielplan steht" onClick={() => go({ k: 'upcoming' })} />
      </>
    )
  }

  if (step.k === 'upcoming' || (step.k === 'announce' && upcomingOwn.length === 0)) {
    title = 'Spiel ankündigen'
    body = (
      <QuickGame
        mode="upcoming"
        onFindTeam={findTeam}
        onAnnounced={(matchId) => {
          onClose()
          showToast('Angekündigt. Lade Freunde ein, zuzuschauen.')
          openMatch(matchId)
        }}
      />
    )
  }

  if (step.k === 'fan') {
    title = 'Welches Spiel?'
    const candidates = world.matches
      .filter((m) => !m.ownMatch && (m.iCheckedIn ? isOver(m, at) === false || at.getTime() - m.start.getTime() < 12 * HOUR : true))
      .filter((m) => m.start.getTime() - BEFORE <= at.getTime() && at.getTime() <= m.start.getTime() + AFTER)
      .sort((a, b) => Number(b.friendsGoing.length + b.friendsPlaying.length > 0) - Number(a.friendsGoing.length + a.friendsPlaying.length > 0) || a.start.getTime() - b.start.getTime())
    body = (
      <>
        <p className="t-meta mt-1 text-ink-2">Spiele, die gerade laufen oder bald beginnen.</p>
        <div className="mt-2">
          {candidates.map((m) => (
            <MatchChoice
              key={m.match.id}
              info={m}
              meta={[`${m.start > at ? 'ab' : 'seit'} ${formatTime(m.start)}`, m.venue.name, m.iCheckedIn ? 'eingecheckt' : ''].filter(Boolean).join(', ')}
              onClick={() => go({ k: 'post', matchId: m.match.id })}
            />
          ))}
        </div>
        {candidates.length === 0 && (
          <>
            <p className="t-body mt-4">Gerade läuft kein Spiel in deiner Nähe. In der Fanzone siehst du, was heute und am Wochenende ansteht.</p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => {
                onClose()
                window.location.hash = '#/fanzone'
              }}
            >
              Spiele ansehen
            </Button>
          </>
        )}
      </>
    )
  }

  if (step.k === 'post' && info) {
    title = info.iCheckedIn ? 'Post ergänzen' : 'Einchecken'
    const canCheckIn = info.iCheckedIn || simulateLocation
    body = (
      <>
        <p className="t-meta mt-1 flex items-center gap-2 text-ink-2">
          <SportIcon sport={info.sport} size={20} aria-hidden />
          {info.home.name} gegen {info.away.name}, {info.venue.name}
        </p>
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
        {photo ? (
          <>
            <img src={photo} alt="Dein Foto vom Spiel" className="-mx-4 mt-4 block aspect-[4/3] w-[calc(100%+32px)] max-w-none bg-surface object-cover" />
            <div className="mt-3 flex gap-2">
              <Button icon={<Camera size={20} aria-hidden />} onClick={() => file.current?.click()}>
                Anderes Foto
              </Button>
              <Button icon={<Trash size={20} aria-hidden />} onClick={() => setPhoto(undefined)}>
                Entfernen
              </Button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="-mx-4 mt-4 flex aspect-[4/3] w-[calc(100%+32px)] flex-col items-center justify-center gap-2 bg-surface active:bg-line"
          >
            <Camera size={40} aria-hidden />
            <span className="t-body-strong">Foto vom Stadion oder Selfie</span>
            <span className="t-meta text-ink-2">Freiwillig</span>
          </button>
        )}
        <div className="mt-6 flex items-baseline justify-between">
          <h3 id="post-note" className="t-title">
            Ein Satz dazu
          </h3>
          <span className="t-meta tabular text-ink-2">
            {note.length} von {NOTE_MAX}
          </span>
        </div>
        <textarea
          aria-labelledby="post-note"
          value={note}
          maxLength={NOTE_MAX}
          rows={2}
          placeholder="z. B. Hexenkessel, ausverkauft"
          onChange={(e) => setNote(e.target.value)}
          className="t-body mt-3 block w-full resize-none rounded-md bg-surface px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        {!info.iCheckedIn && (
          <div className="mt-6 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="t-meta-strong">Standort simulieren</p>
              <p className="t-meta text-ink-2">{simulateLocation ? 'Die App tut so, als wärst du am Spiel.' : 'Einchecken geht nur in der Halle.'}</p>
            </div>
            <Switch label="Standort simulieren" checked={simulateLocation} onChange={setSimulateLocation} />
          </div>
        )}
        {problem && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {problem}
          </p>
        )}
      </>
    )
    footer = (
      <Button
        variant="primary"
        disabled={!canCheckIn || saving}
        onClick={async () => {
          setSaving(true)
          setProblem('')
          try {
            const fresh = !mine
            const before = myBadges(world).filter((b) => b.earned).map((b) => b.id)
            await checkIn(info.match.id, { note: note.trim() || undefined, photo })
            onClose()
            if (fresh) showReward(info.match.id, before)
            // Der Post erscheint in der Crew
            window.location.hash = '#/crew'
          } catch (error) {
            setProblem(problemOf(error, 'Das liess sich nicht speichern. Prüfe die Verbindung und versuch es nochmals.'))
          }
          setSaving(false)
        }}
      >
        {saving ? 'Wird gepostet …' : info.iCheckedIn ? 'Posten' : 'Einchecken und posten'}
      </Button>
    )
  }

  if (step.k === 'contest' || step.k === 'plan') ({ title, body, footer } = contest)

  if (step.k === 'cheered') {
    const podium = /(^|\D)[1-3]\. ?rang|sieg|gewonnen|gold|silber|bronze|kranz/i.test(step.result)
    const bad = !podium && /lief nicht|niederlage|verloren/i.test(step.result)
    const fans = editing?.cheers.length ?? 0
    title = 'Gepostet'
    body = (
      <div className="flex flex-col items-center pt-4 text-center">
        <Murmel name={bad ? 'fragt' : podium ? 'medaille' : 'jubelt'} className="pop-in h-60 w-auto" />
        <h2 className="t-display mt-6 break-words">{step.result}</h2>
        <p className="t-body mt-2 text-ink-2">
          {bad ? 'Nächstes Mal. ' : ''}
          {fans > 0 ? (fans === 1 ? 'Wer dich angefeuert hat, sieht jetzt dein Resultat.' : `Die ${fans} Leute, die dich angefeuert haben, sehen jetzt dein Resultat.`) : 'Deine Freunde sehen jetzt dein Resultat.'}
        </p>
      </div>
    )
    footer = (
      <Button
        variant="primary"
        onClick={() => {
          onClose()
          window.location.hash = '#/crew'
        }}
      >
        Fertig
      </Button>
    )
  }

  if (step.k === 'done') {
    const posted = world.matchById.get(step.matchId)
    if (posted) {
      const teamId = world.me.teamIds.includes(posted.away.id) && !world.me.teamIds.includes(posted.home.id) ? posted.away.id : posted.home.id
      return (
        <Sheet open onClose={onClose} label="Gepostet" bare>
          <Celebration
            info={posted}
            teamId={teamId}
            stats={step.stats}
            queued={step.queued}
            onShare={() => {
              onClose()
              openShare(posted.match.id)
            }}
            onClose={onClose}
          />
        </Sheet>
      )
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      label={title}
      footer={footer}
      lead={
        steps.length > 1 && (
          <button type="button" aria-label="Zurück" onClick={back} className="grid size-11 place-items-center rounded-full active:bg-surface">
            <ArrowLeft size={24} aria-hidden />
          </button>
        )
      }
    >
      <div className="px-4 pb-8">
        {step.k !== 'cheered' && <h2 className="t-display">{title}</h2>}
        {body}
      </div>
    </Sheet>
  )
}

/** Das grosse Plus: Spiel oder Wettkampf posten, ankündigen oder zuschauen */
export function PostSheet() {
  const { post, closePost } = useUi()
  if (!post) return null
  const start: Step = post.matchId ? { k: 'post', matchId: post.matchId } : post.start ? { k: post.start } : { k: 'choose' }
  return <Flow key={[post.contestId ?? post.matchId, post.start].join(':')} start={start} contestId={post.contestId} result={post.result} onClose={closePost} />
}
