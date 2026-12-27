import type { ActivityEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { AvatarStack } from './Avatar'
import { CardActions, CardHead, CommentPreview, MenuButton } from './PostCard'
import { showToast } from './Feedback'
import type { MenuTarget } from './ReportMenu'
import { SportGlyph } from './SportGlyph'

/**
 * Eigener Eintrag im Feed. Ein Wettkampf zeigt Foto und Resultat gross, wie ein
 * Spiel. Ein Training bleibt klein, weil davon viele kommen.
 */
export function ActivityPost({ activity, onMenu }: { activity: ActivityEntry; onMenu(target: MenuTarget): void }) {
  const { world, applaudActivity } = useAppData()
  const { openActivity } = useUi()
  const { user, sport, result, note, photo, place, companions } = activity
  const mine = user.id === world.me.id
  const big = activity.kind === 'competition'
  const open = () => openActivity(activity.id)
  const alt = `Foto von ${mine ? 'dir' : user.name.split(' ')[0]}, ${sport}`
  return (
    <li className="card relative mx-4 mb-3 overflow-hidden pb-1">
      <button type="button" onClick={open} className="block w-full text-left active:bg-surface">
        <CardHead people={[user]} name={mine ? 'Du' : user.name} role={big ? 'competed' : 'trained'} tone="neutral" when={activity.day} />
        {big && photo && <img src={photo} alt={alt} loading="lazy" className="mb-3 block aspect-[4/3] w-full bg-surface object-cover" />}
        <span className="flex gap-3 px-4 pb-2">
          <span className="min-w-0 flex-1">
            <span className="t-meta-strong flex items-center gap-2 text-ink-2">
              <SportGlyph sport={sport} size={20} aria-hidden className="shrink-0" />
              <span className="min-w-0 break-words">{sport}</span>
            </span>
            {result && <span className={`${big ? 't-display' : 't-title'} mt-1 block break-words`}>{result}</span>}
            {note && <span className="t-body mt-1 block break-words">{note}</span>}
          </span>
          {!big && photo && <img src={photo} alt={alt} loading="lazy" className="block size-24 shrink-0 rounded-md bg-surface object-cover" />}
        </span>
        {(place || companions.length > 0) && (
          <span className="flex min-h-9 items-center gap-3 px-4">
            <span className="t-meta min-w-0 truncate text-ink-2">{place}</span>
            <span className="ml-auto shrink-0">
              <AvatarStack size={24} people={companions.map((u) => ({ user: u, playing: false }))} />
            </span>
          </span>
        )}
        <CommentPreview comments={activity.comments} me={world.me} />
      </button>
      <CardActions
        applause={{ count: activity.applause, mine: activity.applaudedByMe, people: activity.applauders, onToggle: (on) => void applaudActivity(activity.id, on).catch(() => showToast('Das hat nicht geklappt. Versuch es nochmals.')) }}
        comments={activity.comments.length}
        onComments={user.viaTeam || user.followed ? undefined : open}
      />
      <MenuButton target={mine ? null : { user, type: 'activity', id: activity.id }} onMenu={onMenu} />
    </li>
  )
}
