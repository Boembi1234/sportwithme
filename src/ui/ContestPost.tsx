import { alsoThere } from '../domain/contests'
import type { ContestEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { AvatarStack } from './Avatar'
import { CardActions, CardHead, CommentPreview, MenuButton } from './PostCard'
import { showToast } from './Feedback'
import type { MenuTarget } from './ReportMenu'
import { SportGlyph } from './SportGlyph'

/** Wettkampf im Feed: Foto und Resultat gross, wie bei einem Spiel */
export function ContestPost({ contest, onMenu }: { contest: ContestEntry; onMenu(target: MenuTarget): void }) {
  const { world, applaudContest } = useAppData()
  const { openContest } = useUi()
  const { user, sport, event, result, note, photo } = contest
  const mine = user.id === world.me.id
  const open = () => openContest(contest.id)
  // Genannte und alle, die vom selben Wettkampf selbst gepostet haben
  const others = [...new Map([...contest.companions, ...alsoThere(world, contest).map((c) => c.user)].map((u) => [u.id, u])).values()]
  return (
    <li className="card relative mx-4 mb-3 overflow-hidden pb-1">
      <button type="button" onClick={open} className="block w-full text-left active:bg-surface">
        <CardHead people={[user]} name={mine ? 'Du' : user.name} role="competed" tone="neutral" when={contest.day} />
        {photo && <img src={photo} alt={`Foto von ${mine ? 'dir' : user.name.split(' ')[0]}, ${event}`} loading="lazy" className="mb-3 block aspect-[4/3] w-full bg-surface object-cover" />}
        <span className="block px-4 pb-2">
          <span className="t-meta-strong flex items-center gap-2 text-ink-2">
            <SportGlyph sport={sport} size={20} aria-hidden className="shrink-0" />
            <span className="min-w-0 break-words">{sport}</span>
          </span>
          <span className="t-display mt-1 block break-words">{result}</span>
          <span className="t-body-strong mt-1 block break-words">{event}</span>
          {note && <span className="t-body mt-1 block break-words">{note}</span>}
        </span>
        {others.length > 0 && (
          <span className="flex min-h-9 items-center gap-2 px-4">
            <AvatarStack size={24} people={others.map((u) => ({ user: u, playing: false }))} />
            <span className="t-meta min-w-0 truncate text-ink-2">
              {others.length === 1 ? (others[0].id === world.me.id ? 'Du warst auch dabei' : `${others[0].name.split(' ')[0]} war auch dabei`) : 'Waren auch dabei'}
            </span>
          </span>
        )}
        <CommentPreview comments={contest.comments} me={world.me} />
      </button>
      <CardActions
        applause={{ count: contest.applause, mine: contest.applaudedByMe, people: contest.applauders, onToggle: (on) => void applaudContest(contest.id, on).catch(() => showToast('Das hat nicht geklappt. Versuch es nochmals.')) }}
        comments={contest.comments.length}
        onComments={user.viaTeam || user.followed ? undefined : open}
      />
      <MenuButton target={mine ? null : { user, type: 'contest', id: contest.id }} onMenu={onMenu} />
    </li>
  )
}
