import { CalendarBlank, CaretRight, Check, MagnifyingGlass } from '@phosphor-icons/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { account } from '../data'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { normalize } from '../domain/ics'
import { cardRecords, playerStreak } from '../domain/player'
import { readSkipped } from '../domain/skipped'
import { leagueName, OPEN_LEAGUE, SPORT_LABEL, type Sport, type Team } from '../domain/types'
import type { World } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Art, type ArtName } from '../ui/Art'
import { Chip } from '../ui/Chip'
import { FIELD } from '../ui/Field'
import { PlayerCard } from '../ui/PlayerCard'
import { SportIcon } from '../ui/SportIcon'
import { shareCrewLink } from '../ui/StartSteps'
import { Celebration } from './Celebration'
import { PhotoStep } from './PhotoStep'
import { QuickGame } from './QuickGame'

/** Gesetzt, sobald der Einstieg durchlaufen oder übersprungen ist; pro Konto, damit ein neues Konto auf demselben Gerät ihn auch sieht */
const doneKey = () => `sportwithme:onboarded:${account?.id ?? 'demo'}`
/** Zum Anschauen ohne Konto: `?einstieg` zeigt den Einstieg auch in der Demo */
const PREVIEW = new URLSearchParams(window.location.search).has('einstieg')
const SPORTS = Object.keys(SPORT_LABEL) as Sport[]
const DAY = 24 * 3_600_000

type Step = 'team' | 'game' | 'party' | 'crew'
const ORDER: Step[] = ['team', 'game', 'crew']

function teamTitle(team: Team) {
  return [team.name, team.label].filter(Boolean).join(' ')
}

/** Wo der Einstieg beginnt; `null`, wenn er nicht (mehr) nötig ist */
function firstStep(world: World): Step | null {
  if (PREVIEW) return 'team'
  // Links auf ein Team, ein Spiel oder eine Person gehen vor
  if (!account || window.location.pathname !== '/' || localStorage.getItem(doneKey()) === '1') return null
  // Wer schon gepostet oder eingecheckt hat, ist nicht neu (etwa auf einem zweiten Gerät)
  if (world.matches.some((i) => i.myReport || i.iCheckedIn)) return null
  return world.me.teamIds.length > 0 ? 'game' : 'team'
}

function Guide({ start, onDone }: { start: Step; onDone(): void }) {
  const { world, createTeam, setMyTeam } = useAppData()
  const { reportMatchId, shareMatchId, openReport, openShare, openTeamFlow } = useUi()
  const [step, setStep] = useState<Step>(start)
  const leagueOf = (team: Team) => world.leagues.find((l) => l.id === team.leagueId)

  // Schritt 1: Team
  const [name, setName] = useState('')
  const [sport, setSport] = useState<Sport | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const myTeam = useMemo(() => {
    const mine = world.me.teamIds.flatMap((id) => world.teams.find((t) => t.id === id) ?? [])
    return mine.find((t) => !t.guest) ?? mine[0]
  }, [world])
  const words = normalize(name).split(' ').filter(Boolean)
  const candidates = world.teams.filter((t) => !t.guest && !(t.opponent && !t.calendarUrl) && (!sport || leagueOf(t)?.sport === sport))
  const found = name.trim().length >= 2 ? candidates.filter((t) => words.every((w) => normalize(teamTitle(t)).includes(w))).slice(0, 4) : []

  // Schritt 2: Spiel
  const at = now()
  const open = world.matches
    .filter((m) => m.ownMatch && !m.myReport && m.start <= at && at.getTime() - m.start.getTime() < 14 * DAY)
    .sort((a, b) => b.start.getTime() - a.start.getTime())
    .slice(0, 3)
  const [other, setOther] = useState(false)
  const [viaReport, setViaReport] = useState(false)
  const [posted, setPosted] = useState<{ matchId: string; stats: Record<string, number>; queued: boolean } | null>(null)
  const hasReport = world.matches.some((i) => i.myReport)
  // Resultat über den Spielplan gepostet: weiter, sobald das Formular zu ist
  useEffect(() => {
    if (!viaReport || reportMatchId) return
    setViaReport(false)
    if (hasReport) setStep('crew')
  }, [viaReport, reportMatchId, hasReport])

  // Schritt 3: Crew
  const [shared, setShared] = useState(false)
  const hasSchedule = Boolean(myTeam?.calendarUrl) || world.matches.some((m) => m.ownMatch && m.start > at)

  function finish() {
    localStorage.setItem(doneKey(), '1')
    onDone()
  }

  async function join(team: Team) {
    setBusy(true)
    setProblem('')
    try {
      await setMyTeam(team.id, true)
      setStep('game')
    } catch {
      setProblem('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setBusy(false)
  }

  async function addTeam() {
    if (!sport) return
    // Genau ein Team heisst schon so: beitreten statt doppelt anlegen
    const same = candidates.filter((t) => leagueOf(t)?.sport === sport && normalize(teamTitle(t)) === normalize(name))
    if (same.length === 1) return join(same[0])
    setBusy(true)
    setProblem('')
    try {
      await createTeam({ name: name.trim(), sport, league: OPEN_LEAGUE, venueId: null })
      setStep('game')
    } catch {
      setProblem('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setBusy(false)
  }

  // Formular und Teilen liegen als Sheets darunter: solange sie offen sind, tritt der Einstieg zurück
  if (reportMatchId || shareMatchId) return null

  if (step === 'party' && posted) {
    const info = world.matchById.get(posted.matchId)
    if (info) {
      const teamId = world.me.teamIds.includes(info.away.id) && !world.me.teamIds.includes(info.home.id) ? info.away.id : info.home.id
      return (
        <div role="dialog" aria-modal aria-label="Gepostet" className="fixed inset-0 z-[45] mx-auto flex max-w-[430px] flex-col bg-paper">
          <Celebration
            info={info}
            teamId={teamId}
            stats={posted.stats}
            queued={posted.queued}
            onShare={() => {
              setStep('crew')
              openShare(info.match.id)
            }}
            onClose={() => setStep('crew')}
          />
        </div>
      )
    }
  }

  const index = ORDER.indexOf(step === 'party' ? 'game' : step)
  const missing = [name.trim().length < 2 ? 'der Name' : '', sport ? '' : 'die Sportart'].filter(Boolean)
  let title = ''
  let lead = ''
  let body: ReactNode = null
  let footer: ReactNode = null
  let art: ArtName | null = null

  if (step === 'team') {
    title = 'Wo spielst du?'
    art = 'tour-start'
    lead = 'Dein Team steht auf deinem Profil und bei jedem Resultat. Name und Sportart genügen.'
    body = (
      <>
        <label className="relative mt-6 block">
          <span className="sr-only">Team oder Verein</span>
          <MagnifyingGlass size={20} aria-hidden className="absolute left-4 top-4 text-ink-2" />
          <input className={`${FIELD} pl-12`} placeholder="Team oder Verein" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Sportart">
          {SPORTS.map((s) => (
            <Chip key={s} active={sport === s} onToggle={() => setSport(sport === s ? null : s)}>
              <SportIcon sport={s} size={18} aria-hidden className="-ml-1 mr-2" />
              {SPORT_LABEL[s]}
            </Chip>
          ))}
        </div>
        {found.length > 0 && (
          <>
            <p className="t-meta mt-6 text-ink-2">Schon bei Sportwithme</p>
            <ul className="mt-1 border-y border-line">
              {found.map((t) => (
                <li key={t.id} className="border-b border-line last:border-b-0">
                  <button type="button" disabled={busy} onClick={() => join(t)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-surface">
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
            <p className="t-meta mt-3 text-ink-2">Nicht dabei? Mit «Weiter» legst du «{name.trim()}» neu an.</p>
          </>
        )}
      </>
    )
    footer = (
      <>
        <Button variant="primary" disabled={missing.length > 0 || busy} onClick={addTeam}>
          {busy ? 'Wird gespeichert …' : 'Weiter'}
        </Button>
        {missing.length > 0 && name.trim().length > 0 && <p className="t-meta mt-2 text-ink-2">Es fehlt noch: {missing.join(', ')}.</p>}
        {problem && (
          <p role="alert" className="t-meta mt-2 text-fan-text">
            {problem}
          </p>
        )}
        <button type="button" onClick={() => setStep('crew')} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
          Ich spiele in keinem Team und schaue nur zu
        </button>
      </>
    )
  }

  if (step === 'game') {
    title = 'Dein letztes Spiel?'
    art = 'tour-posten'
    lead = 'Gegner, Resultat, deine Tore. Damit beginnt deine Saison: Bilanz, Serie und Rangliste unter Freunden.'
    body =
      open.length > 0 && !other ? (
        <>
          <p className="t-meta mt-6 text-ink-2">Aus dem Spielplan, noch ohne Resultat</p>
          <div className="mt-1 border-t border-line">
            {open.map((m) => (
              <button
                key={m.match.id}
                type="button"
                onClick={() => {
                  setViaReport(true)
                  openReport(m.match.id)
                }}
                className="flex min-h-16 w-full items-center gap-3 border-b border-line py-3 text-left active:bg-surface"
              >
                <SportIcon sport={m.sport} size={24} aria-hidden className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong line-clamp-2 block">
                    {m.home.name} gegen {m.away.name}
                  </span>
                  <span className="t-meta block truncate text-ink-2">{formatDateShort(m.start)}</span>
                </span>
                <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setOther(true)} className="t-body-strong flex h-12 items-center active:opacity-60">
            Anderes Spiel posten
          </button>
        </>
      ) : (
        <QuickGame
          mode="played"
          hideIntro
          lockTeamId={myTeam?.id}
          onPosted={(matchId, stats, queued) => {
            setPosted({ matchId, stats, queued })
            setStep('party')
          }}
        />
      )
  }

  if (step === 'crew') {
    const card = cardRecords(world, world.me.id)
    title = hasReport ? 'Deine Saison läuft' : 'Hol deine Freunde'
    art = hasReport ? 'feier' : 'tour-einladen'
    lead = hasReport
      ? 'Das ist deine Spielerkarte. Mit jedem Spiel wächst sie: Bilanz, Serie und Rangliste unter Freunden.'
      : 'Sportwithme lebt von den Leuten, mit denen du spielst und zuschaust.'
    body = (
      <>
        {(card.teams.length > 0 || card.single.games > 0) && (
          <div className="-mx-4 mt-6">
            <PlayerCard user={world.me} records={card.teams} single={card.single} streak={playerStreak(world, world.me.id, at, readSkipped())} isMe />
          </div>
        )}
        <h2 className="t-title mt-8">Wer soll es sehen?</h2>
        <p className="t-body mt-1 text-ink-2">Schick deinen Link an Freunde und Teamkollegen. Wer mitmacht, sieht deine Spiele und du ihre.</p>
        {myTeam && !myTeam.guest && !hasSchedule && (
          <button
            type="button"
            onClick={() => {
              finish()
              openTeamFlow({ teamId: myTeam.id, step: 'import' })
            }}
            className="mt-6 flex min-h-16 w-full items-center gap-3 border-y border-line py-3 text-left active:bg-surface"
          >
            <CalendarBlank size={24} aria-hidden className="shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="t-body-strong block">Spielplan holen</span>
              <span className="t-meta block text-ink-2">Dann stehen deine Spiele schon da, und du tippst nur noch das Resultat. Geht auch später.</span>
            </span>
            <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
          </button>
        )}
      </>
    )
    footer = (
      <div className="flex gap-2">
        <Button
          variant={shared ? 'secondary' : 'primary'}
          icon={shared ? <Check size={20} weight="bold" aria-hidden /> : undefined}
          onClick={async () => {
            await shareCrewLink().catch(() => undefined)
            setShared(true)
          }}
        >
          {shared ? 'Nochmals teilen' : 'Link teilen'}
        </Button>
        <Button variant={shared ? 'primary' : 'secondary'} onClick={finish}>
          Fertig
        </Button>
      </div>
    )
  }

  return (
    <div role="dialog" aria-modal aria-labelledby="einstieg-title" className="fixed inset-0 z-[45] mx-auto flex max-w-[430px] flex-col bg-paper">
      <div className="flex shrink-0 items-center gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div role="img" aria-label={`Schritt ${index + 1} von ${ORDER.length}`} className="flex flex-1 gap-1">
          {ORDER.map((s, i) => (
            <span key={s} className={['h-1 flex-1 rounded-full', i <= index ? 'bg-ink' : 'bg-line'].join(' ')} />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (step === 'crew' ? finish() : setStep(ORDER[index + 1]))}
          className="t-meta-strong -mr-2 flex h-11 items-center px-2 text-ink-2 active:opacity-60"
        >
          Überspringen
        </button>
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
        {art && <Art name={art} className="mt-4 h-36 w-auto" />}
        <h1 id="einstieg-title" className="t-display mt-4">
          {title}
        </h1>
        <p className="t-body mt-2 text-ink-2">{lead}</p>
        {body}
      </div>
      {footer && <div className="shrink-0 border-t border-line bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
    </div>
  )
}

/**
 * Nach der Anmeldung: Team, letztes Spiel, Crew. Jeder Schritt lässt sich
 * überspringen; der Spielplan ist ein Angebot am Schluss, keine Bedingung.
 * Danach fragt die App einmal nach dem Profilfoto.
 */
export function FirstSteps() {
  const { world } = useAppData()
  const [start, setStart] = useState<Step | null>(() => firstStep(world))
  if (start) return <Guide start={start} onDone={() => setStart(null)} />
  return account ? <PhotoStep /> : null
}
