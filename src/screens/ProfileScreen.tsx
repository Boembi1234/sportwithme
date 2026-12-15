import {
  Buildings,
  CaretRight,
  Check,
  HandsClapping,
  Heart,
  Lightning,
  MapTrifold,
  Medal,
  Stamp as StampIcon,
  UsersThree,
  type Icon,
} from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { myBadges, type BadgeIcon } from '../domain/badges'
import { CANTON_NAME } from '../domain/cantons'
import { now } from '../domain/clock'
import { formatDayMonthNumeric } from '../domain/dates'
import { playerSeasons, REPORT_STATS } from '../domain/reports'
import { SPORT_LABEL, type Sport } from '../domain/types'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { account } from '../data'
import { friendUrl, signOut } from './Account'
import { teamTitle } from './TeamFlow'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { SportIcon } from '../ui/SportIcon'
import { Stat } from '../ui/Stat'
import { SwissMap } from '../ui/SwissMap'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball']

const BADGE_ICON: Record<BadgeIcon, Icon> = {
  stamp: StampIcon,
  buildings: Buildings,
  medal: Medal,
  map: MapTrifold,
  heart: Heart,
  users: UsersThree,
  lightning: Lightning,
  hands: HandsClapping,
}

/** Saison läuft von August bis Juli */
function seasonLabel(date: Date) {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `Saison ${start}/${String((start + 1) % 100).padStart(2, '0')}`
}

function CollectionHeading({ title, have, of }: { title: string; have: number; of: number }) {
  return (
    <div className="flex items-baseline justify-between px-4">
      <h3 className="t-body-strong">{title}</h3>
      <span className="t-meta tabular text-ink-2">
        {have} von {of}
      </span>
    </div>
  )
}

export function ProfileScreen() {
  const { world, reset } = useAppData()
  const { openTeamFlow, openAccount } = useUi()
  const [linkNote, setLinkNote] = useState('')
  const leagueName = new Map(world.leagues.map((l) => [l.id, l]))
  const mine = world.standings.get(world.me.id)!
  const rank = world.ranking.findIndex((s) => s.user.id === world.me.id) + 1
  const badges = useMemo(() => myBadges(world), [world])
  const seasons = useMemo(() => playerSeasons(world), [world])

  // Datum des ersten Besuchs je Halle, für den Stempel in der Sammlung
  const firstVisit = useMemo(() => {
    const visits = new Map<string, Date>()
    for (const { checkIn } of mine.checkIns) {
      const info = world.matchById.get(checkIn.matchId)!
      if (!visits.has(info.venue.id)) visits.set(info.venue.id, info.start)
    }
    return visits
  }, [mine, world])

  const venues = useMemo(
    () =>
      [...world.venues].sort(
        (a, b) =>
          Number(firstVisit.has(b.id)) - Number(firstVisit.has(a.id)) ||
          (firstVisit.get(a.id)?.getTime() ?? 0) - (firstVisit.get(b.id)?.getTime() ?? 0) ||
          a.name.localeCompare(b.name, 'de'),
      ),
    [world, firstVisit],
  )
  const cantonNames = [...mine.collection.cantons].map((id) => CANTON_NAME[id]).sort((a, b) => a.localeCompare(b, 'de'))

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
      <header className="flex items-center gap-4 px-4 pt-6">
        <Avatar user={world.me} size={64} />
        <div className="min-w-0">
          <h1 className="t-display truncate">{world.me.name}</h1>
          <p className="t-meta truncate text-ink-2">
            {[...world.myTeams.map((team) => team.name), seasonLabel(now())].join(', ')}
          </p>
        </div>
      </header>

      <p className="mt-6 flex items-baseline gap-2 px-4">
        <span className="t-numeral text-accent">{mine.points}</span>
        <span className="t-meta text-ink-2">Punkte</span>
      </p>
      <dl className="mt-4 flex gap-4 px-4">
        <Stat label="Spiele" value={mine.checkIns.length} />
        <Stat label="Hallen" value={mine.collection.venues.size} />
        <Stat label="Rang" value={`${rank}.`} />
      </dl>

      <h2 className="t-title mt-8 px-4">Meine Teams</h2>
      <div className="mt-2">
        {world.myTeams.map((team) => {
          const league = leagueName.get(team.leagueId)!
          return (
            <button key={team.id} type="button" onClick={() => openTeamFlow({ teamId: team.id })} className="flex h-14 w-full items-center gap-3 px-4 text-left active:bg-surface">
              <SportIcon sport={league.sport} size={24} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate">{teamTitle(team)}</span>
                <span className="t-meta block truncate text-ink-2">{league.name}</span>
              </span>
              <CaretRight size={20} aria-hidden className="text-ink-3" />
            </button>
          )
        })}
        {world.myTeams.length === 0 && <p className="t-meta px-4 text-ink-2">Spielst du selbst? Dann erscheinen deine Spiele bei deinen Freunden.</p>}
      </div>
      <div className="mt-2 px-4">
        <Button onClick={() => openTeamFlow({ teamId: null })}>Team hinzufügen</Button>
      </div>

      <h2 className="t-title mt-8 px-4">Rangliste</h2>
      <ol className="mt-2">
        {world.ranking.map((standing, index) => {
          const isMe = standing.user.id === world.me.id
          return (
            <li key={standing.user.id} className={['flex h-14 items-center gap-3 px-4', isMe ? 'bg-accent-tint' : ''].join(' ')}>
              <span className="t-body-strong tabular w-6 text-ink-2">{index + 1}</span>
              <Avatar user={standing.user} />
              <span className="t-body-strong min-w-0 flex-1 truncate">{isMe ? 'Du' : standing.user.name}</span>
              <span className="t-body-strong tabular">{standing.points}</span>
            </li>
          )
        })}
      </ol>

      {seasons.map((season) => (
        <section key={season.sport}>
          <h2 className="t-title mt-8 px-4">Meine Spiele</h2>
          <p className="t-meta mt-1 flex items-center gap-2 px-4 text-ink-2">
            <SportIcon sport={season.sport} size={20} aria-hidden />
            {SPORT_LABEL[season.sport]}, aus deinen Spielberichten
          </p>
          <dl className="mt-4 flex gap-4 px-4">
            <Stat label="Spiele" value={season.games} />
            {REPORT_STATS[season.sport].map((def) => (
              <Stat key={def.key} label={def.short} value={season.totals[def.key]} />
            ))}
          </dl>
        </section>
      ))}

      <h2 className="t-title mt-8 px-4">Sammlung</h2>

      <div className="mt-4">
        <CollectionHeading title="Kantone" have={mine.collection.cantons.size} of={26} />
        <div className="mt-3 px-4">
          <SwissMap unlocked={mine.collection.cantons} />
        </div>
        {cantonNames.length > 0 && <p className="t-meta mt-3 px-4 text-ink-2">{cantonNames.join(', ')}</p>}
      </div>

      <div className="mt-8">
        <CollectionHeading title="Hallen und Stadien" have={mine.collection.venues.size} of={world.venues.length} />
        <ul className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-4">
          {venues.map((venue) => {
            const date = firstVisit.get(venue.id)
            return (
              <li key={venue.id} lang="de" className="w-20 shrink-0">
                {date ? (
                  <span className="t-caption tabular grid size-14 -rotate-8 place-items-center rounded-full border-2 border-accent font-semibold text-accent-pressed">
                    {formatDayMonthNumeric(date)}
                  </span>
                ) : (
                  <span className="block size-14 rounded-full border border-dashed border-ink-3" />
                )}
                <span className={['t-caption mt-2 line-clamp-2 hyphens-auto', date ? 'text-ink' : 'text-ink-2'].join(' ')}>
                  {venue.name}
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-8">
        <CollectionHeading title="Sportarten" have={mine.collection.sports.size} of={SPORTS.length} />
        <ul className="mt-3 flex gap-3 px-4">
          {SPORTS.map((sport) => {
            const have = mine.collection.sports.has(sport)
            return (
              <li key={sport} className="w-18">
                <span
                  className={[
                    'grid size-14 place-items-center rounded-full',
                    have ? 'border-2 border-accent text-accent-pressed' : 'border border-dashed border-ink-3 text-ink-3',
                  ].join(' ')}
                >
                  <SportIcon sport={sport} size={24} aria-hidden />
                </span>
                <span className={['t-caption mt-2 block', have ? 'text-ink' : 'text-ink-2'].join(' ')}>{SPORT_LABEL[sport]}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-8">
        <CollectionHeading title="Ligen" have={mine.collection.leagues.size} of={world.leagues.length} />
        <ul className="mt-3 flex flex-wrap gap-2 px-4">
          {world.leagues.map((league) => {
            const have = mine.collection.leagues.has(league.id)
            return (
              <li
                key={league.id}
                className={[
                  't-meta flex h-8 items-center gap-1 rounded-sm px-2',
                  have ? 'bg-accent-tint text-accent-pressed' : 'bg-surface text-ink-2',
                ].join(' ')}
              >
                <SportIcon sport={league.sport} size={16} />
                {league.name}
              </li>
            )
          })}
        </ul>
      </div>

      <h2 className="t-title mt-8 px-4">Abzeichen</h2>
      <ul className="mt-2">
        {badges.map((badge) => {
          const BadgeIconComponent = BADGE_ICON[badge.icon]
          return (
            <li key={badge.id} className="flex min-h-16 items-center gap-3 px-4 py-2">
              <span
                className={[
                  'grid size-11 shrink-0 place-items-center rounded-full',
                  badge.earned ? 'bg-accent-tint text-accent-pressed' : 'bg-surface text-ink-3',
                ].join(' ')}
              >
                <BadgeIconComponent size={24} weight={badge.earned ? 'fill' : 'regular'} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block">{badge.title}</span>
                <span className="t-meta block text-ink-2">{badge.description}</span>
              </span>
              {badge.earned ? (
                <Check size={24} weight="bold" className="text-accent" aria-label="Erreicht" />
              ) : (
                <span className="t-meta tabular text-ink-2">
                  {badge.progress} von {badge.target}
                </span>
              )}
            </li>
          )
        })}
      </ul>

      {account ? (
        <div className="mt-8 border-t border-line px-4 pb-8 pt-6">
          <h2 className="t-title">Freunde</h2>
          <p className="t-meta mt-1 text-ink-2">
            {world.friends.length === 0
              ? 'Noch keine Freunde. Schick deinen Link, wer ihn öffnet, kann dich hinzufügen.'
              : `${world.friends.length} ${world.friends.length === 1 ? 'Freund' : 'Freunde'}. Schick deinen Link, um weitere hinzuzufügen.`}
          </p>
          <Button
            className="mt-3"
            onClick={async () => {
              const url = friendUrl(account!.id)
              const text = `Folge mir auf Sportwithme, dann sehen wir, wo wir spielen und zuschauen:`
              try {
                if (navigator.share) return void (await navigator.share({ text, url }))
              } catch {
                return
              }
              const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(() => true, () => false)
              setLinkNote(copied ? 'Link kopiert.' : url)
            }}
          >
            Freunde einladen
          </Button>
          {linkNote && <p role="status" className="t-meta mt-2 break-all text-ink-2">{linkNote}</p>}
          <p className="t-meta mt-8 text-ink-2">Angemeldet als {account.email}</p>
          <Button variant="quiet" className="mt-1" onClick={() => signOut()}>
            Abmelden
          </Button>
        </div>
      ) : (
        <div className="mt-8 border-t border-line px-4 pb-8 pt-6">
          <p className="t-meta text-ink-2">
            Du siehst die Demo mit Beispielfreunden. Zusagen und Check-ins liegen nur auf diesem Gerät.
          </p>
          <Button variant="primary" className="mt-3" onClick={openAccount}>
            Anmelden oder Konto erstellen
          </Button>
          <Button variant="quiet" className="mt-2" onClick={() => reset()}>
            Demo zurücksetzen
          </Button>
        </div>
      )}
    </div>
  )
}
