import { myBadges } from '../domain/badges'
import { ArrowLeft, Binoculars, Camera, CaretRight, Check, Plus, Trophy, Trash, TShirt } from '@phosphor-icons/react'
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
import { OtherGame } from './OtherGame'

const NOTE_MAX = 140
const HOUR = 3_600_000
/** Als Fan postet man ab einer Stunde vor Anpfiff bis drei Stunden danach */
const BEFORE = 1 * HOUR
const AFTER = 3 * HOUR
const OWN_DAYS = 14

type Step = { k: 'choose' } | { k: 'play' } | { k: 'fan' } | { k: 'own' } | { k: 'other' } | { k: 'post'; matchId: string }

function Choice({ icon, title, meta, onClick }: { icon: ReactNode; title: string; meta: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-20 w-full items-center gap-4 border-b border-line py-3 text-left active:bg-surface">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface">{icon}</span>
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
      <Button variant={active ? 'secondary' : 'primary'} className="mt-4" icon={active ? <Check size={20} weight="bold" aria-hidden /> : undefined} onClick={onClick}>
        {action}
      </Button>
    </section>
  )
}

/** Kleinere Zeile unter dem Moment */
function SmallChoice({ icon, title, onClick }: { icon: ReactNode; title: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left active:bg-surface">
      <span className="shrink-0 text-ink-2">{icon}</span>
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

function Flow({ start, onClose }: { start: Step; onClose(): void }) {
  const { world, checkIn, setPlaying } = useAppData()
  const { openMatch, openReport, openTeamFlow, showReward, simulateLocation, setSimulateLocation } = useUi()
  const [steps, setSteps] = useState<Step[]>([start])
  const step = steps[steps.length - 1]
  const go = (next: Step) => setSteps((prev) => [...prev, next])
  const back = () => setSteps((prev) => prev.slice(0, -1))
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
    .filter((m) => m.ownMatch && !isOver(m, at))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  const todays = upcomingOwn.filter((m) => m.start <= dayEnd)
  const nextOwn = upcomingOwn[0]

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
      const opp = opponent(world, pending)
      moment = (
        <Moment
          eyebrow={`Gespielt, ${formatDateShort(pending.start)}`}
          title={`Gegen ${opp.name}`}
          meta="Wie ist es ausgegangen? Resultat, Tore, ein Foto."
          action="Resultat posten"
          onClick={() => {
            onClose()
            openReport(pending.match.id)
          }}
        />
      )
    } else if (today) {
      moment = (
        <Moment
          eyebrow={`Heute, ${formatTime(today.start)}`}
          title={`Gegen ${opponent(world, today).name}`}
          meta={today.venue.name}
          action={today.iPlay ? 'Du spielst' : `Ich spiele, ${formatTime(today.start)}`}
          active={today.iPlay}
          onClick={() => setPlaying(today.match.id, teamOf(today), !today.iPlay)}
        />
      )
    } else if (nextOwn) {
      moment = (
        <Moment
          eyebrow={`Nächstes Spiel: ${formatDateShort(nextOwn.start)}, ${formatTime(nextOwn.start)}`}
          title={`Gegen ${opponent(world, nextOwn).name}`}
          meta={nextOwn.venue.name}
          action={nextOwn.iPlay ? 'Angesagt' : 'Ansagen'}
          active={nextOwn.iPlay}
          onClick={() => setPlaying(nextOwn.match.id, teamOf(nextOwn), !nextOwn.iPlay)}
        />
      )
    }
    body = moment ? (
      <>
        {moment}
        <div className="mt-4">
          {!today && <SmallChoice icon={<TShirt size={24} aria-hidden />} title="Ich spiele heute" onClick={() => go({ k: 'play' })} />}
          <SmallChoice icon={<Binoculars size={24} aria-hidden />} title="Ich schaue zu" onClick={() => go({ k: 'fan' })} />
          {Boolean(pending) === Boolean(today && today.start <= at && !today.myReport) && <SmallChoice icon={<Trophy size={24} aria-hidden />} title="Resultat posten" onClick={() => go({ k: 'own' })} />}
          <SmallChoice icon={<Plus size={24} aria-hidden />} title="Spiel erfassen" onClick={() => go({ k: 'other' })} />
        </div>
      </>
    ) : (
      <div className="mt-4">
        <Choice icon={<TShirt size={28} aria-hidden />} title="Ich spiele heute" meta="Deine Crew sieht, dass du spielst, und kann vorbeikommen" onClick={() => go({ k: 'play' })} />
        <Choice icon={<Binoculars size={28} aria-hidden />} title="Ich schaue zu" meta="Einchecken, Foto vom Spiel, ein Satz dazu" onClick={() => go({ k: 'fan' })} />
        <Choice icon={<Trophy size={28} aria-hidden />} title="Resultat posten" meta="Wie es ausging, deine Tore und Assists, ein Foto" onClick={() => go({ k: 'own' })} />
        <Choice icon={<Plus size={28} aria-hidden />} title="Spiel erfassen" meta="Plauschspiel, Firmenliga, beim Team eines Freundes, vorher oder nachher" onClick={() => go({ k: 'other' })} />
      </div>
    )
  }

  if (step.k === 'play') {
    title = 'Ich spiele heute'
    body = (
      <>
        {world.myTeams.length === 0 ? (
          <>
            <p className="t-body mt-2">Füge zuerst dein Team hinzu. Dann erscheinen deine Spiele hier.</p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => {
                onClose()
                openTeamFlow({ teamId: null })
              }}
            >
              Team hinzufügen
            </Button>
          </>
        ) : todays.length === 0 ? (
          nextOwn ? (
            <>
              <p className="t-body mt-4">
                Heute kein Spiel. Dein nächstes: {formatDateShort(nextOwn.start)}, {formatTime(nextOwn.start)} gegen {opponent(world, nextOwn).name}.
              </p>
              <Button
                variant={nextOwn.iPlay ? 'secondary' : 'primary'}
                className="mt-4"
                icon={nextOwn.iPlay ? <Check size={20} weight="bold" aria-hidden /> : undefined}
                onClick={() => setPlaying(nextOwn.match.id, teamOf(nextOwn), !nextOwn.iPlay)}
              >
                {nextOwn.iPlay ? 'Angesagt' : 'Ansagen'}
              </Button>
            </>
          ) : (
            <p className="t-body mt-4">Heute kein Spiel, und im Kalender steht noch keins.</p>
          )
        ) : (
          <>
            <p className="t-meta mt-1 text-ink-2">Tippe dein Spiel an. Deine Crew sieht es in Home.</p>
            <div className="mt-2">
              {todays.map((m) => (
                <button
                  key={m.match.id}
                  type="button"
                  aria-pressed={m.iPlay}
                  onClick={() => setPlaying(m.match.id, teamOf(m), !m.iPlay)}
                  className="flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-left active:bg-surface"
                >
                  <SportIcon sport={m.sport} size={24} aria-hidden className="shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="t-body-strong line-clamp-2 block">
                      {m.home.name} gegen {m.away.name}
                    </span>
                    <span className="t-meta block truncate text-ink-2">
                      {formatTime(m.start)}, {m.venue.name}
                    </span>
                  </span>
                  <span
                    className={[
                      't-meta-strong flex h-9 shrink-0 items-center gap-1 rounded-full px-3',
                      m.iPlay ? 'bg-ink text-paper' : 'bg-surface',
                    ].join(' ')}
                  >
                    {m.iPlay && <Check size={16} weight="bold" aria-hidden />}
                    {m.iPlay ? 'Du spielst' : 'Ich spiele'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </>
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

  if (step.k === 'own') {
    title = 'Resultat posten'
    const recent = world.matches.filter((m) => m.ownMatch && m.start <= at && at.getTime() - m.start.getTime() < OWN_DAYS * 24 * HOUR)
    // Schon gepostete Resultate stehen nicht mehr hier; bearbeiten geht im Spiel
    const own = recent.filter((m) => !m.myReport).sort((a, b) => b.start.getTime() - a.start.getTime())
    body = (
      <>
        {world.myTeams.length === 0 ? (
          <>
            <p className="t-body mt-2">Füge zuerst dein Team hinzu. Dann erscheinen deine Spiele hier, sobald sie vorbei sind.</p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => {
                onClose()
                openTeamFlow({ teamId: null })
              }}
            >
              Team hinzufügen
            </Button>
          </>
        ) : (
          <>
            <p className="t-meta mt-1 text-ink-2">Deine Spiele der letzten {OWN_DAYS} Tage ohne Resultat.</p>
            <div className="mt-2">
              {own.map((m) => (
                <MatchChoice
                  key={m.match.id}
                  info={m}
                  meta={`${formatDateShort(m.start)}, noch kein Resultat`}
                  onClick={() => {
                    onClose()
                    openReport(m.match.id)
                  }}
                />
              ))}
            </div>
            {own.length === 0 && (
              <p className="t-body mt-4">
                {recent.length > 0
                  ? `Alle Resultate der letzten ${OWN_DAYS} Tage sind gepostet.`
                  : `In den letzten ${OWN_DAYS} Tagen hast du kein Spiel gespielt.`}
              </p>
            )}
          </>
        )}
        <Choice icon={<Plus size={28} aria-hidden />} title="Spiel fehlt?" meta="Selbst erfassen: Plauschspiel, Firmenliga, beim Team eines Freundes" onClick={() => go({ k: 'other' })} />
      </>
    )
  }

  if (step.k === 'other') {
    title = 'Spiel erfassen'
    body = (
      <OtherGame
        onCreated={(id, upcoming) => {
          onClose()
          // Kommendes Spiel: im Spiel Freunde einladen; vorbei: gleich das Resultat
          if (upcoming) openMatch(id)
          else openReport(id)
        }}
      />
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
          <p role="alert" className="t-meta mt-3 text-accent-pressed">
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
          } catch {
            setProblem('Das liess sich nicht speichern. Prüfe die Verbindung und versuch es nochmals.')
          }
          setSaving(false)
        }}
      >
        {saving ? 'Wird gepostet …' : info.iCheckedIn ? 'Posten' : 'Einchecken und posten'}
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
          <button type="button" aria-label="Zurück" onClick={back} className="grid size-11 place-items-center rounded-full active:bg-surface">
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

/** Das grosse Plus: ich spiele heute, ich schaue zu oder ein Resultat posten */
export function PostSheet() {
  const { post, closePost } = useUi()
  if (!post) return null
  return <Flow key={post.matchId ?? 'wahl'} start={post.matchId ? { k: 'post', matchId: post.matchId } : { k: 'choose' }} onClose={closePost} />
}
