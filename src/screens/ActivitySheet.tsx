import { DotsThree, MapPin, PencilSimple, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { formatDateLong } from '../domain/dates'
import type { ActivityEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Comments } from '../ui/Comments'
import { confirmAction, showToast } from '../ui/Feedback'
import { ApplauseButton } from '../ui/ReportBody'
import { ReportMenu, type MenuTarget } from '../ui/ReportMenu'
import { Sheet } from '../ui/Sheet'
import { SportGlyph } from '../ui/SportGlyph'

const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

/** Ein Eintrag ganz: Foto, Resultat, Begleitung, Applaus und Kommentare */
export function ActivitySheet() {
  const { world, applaudActivity, commentActivity, deleteActivityComment, deleteActivity, leaveActivity } = useAppData()
  const { activityId, closeActivity, editActivity } = useUi()
  const current = activityId ? (world.activities.find((a) => a.id === activityId) ?? null) : null
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<ActivityEntry | null>(current)
  const [menu, setMenu] = useState<MenuTarget | null>(null)
  if (current && current !== last) setLast(current)
  const activity = current ?? last
  if (!activity) return null

  const { user, sport, result, note, photo, place, companions } = activity
  const mine = user.id === world.me.id
  const near = !user.viaTeam && !user.followed
  const run = (task: Promise<void>, done: string) =>
    task.then(
      () => showToast(done),
      () => showToast(FAILED),
    )

  return (
    <Sheet
      open={current !== null}
      onClose={closeActivity}
      label={`${sport} von ${mine ? 'dir' : user.name}`}
      action={
        !mine && (
          <button
            type="button"
            aria-label={`Weitere Aktionen zum Beitrag von ${user.name}`}
            onClick={() => setMenu({ user, type: 'activity', id: activity.id })}
            className="grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <DotsThree size={24} weight="bold" aria-hidden />
          </button>
        )
      }
    >
      <div className="px-4 pb-8">
        <div className="flex items-center gap-3">
          <Avatar user={user} />
          <div className="min-w-0">
            <p className="t-body-strong truncate">{mine ? 'Du' : user.name}</p>
            <p className="t-meta text-ink-2">
              {activity.kind === 'competition' ? 'Wettkampf' : 'Training'}, {formatDateLong(activity.day)}
            </p>
          </div>
        </div>
        {photo && <img src={photo} alt={`Foto von ${mine ? 'dir' : user.name.split(' ')[0]}, ${sport}`} className="-mx-4 mt-4 block w-[calc(100%+32px)] max-w-none bg-surface" />}
        <p className="t-meta-strong mt-4 flex items-center gap-2 text-ink-2">
          <SportGlyph sport={sport} size={20} aria-hidden className="shrink-0" />
          <span className="min-w-0 break-words">{sport}</span>
        </p>
        {result && <h2 className="t-display mt-1 break-words">{result}</h2>}
        {note && <p className="t-body mt-2 break-words">{note}</p>}
        {place && (
          <p className="t-body mt-3 flex items-center gap-2">
            <MapPin size={20} aria-hidden className="shrink-0 text-ink-2" />
            <span className="min-w-0 break-words">{place}</span>
          </p>
        )}
        <div className="mt-2">
          <ApplauseButton
            state={{ count: activity.applause, mine: activity.applaudedByMe, people: activity.applauders }}
            onToggle={(on) => void applaudActivity(activity.id, on).catch(() => showToast(FAILED))}
          />
        </div>

        {companions.length > 0 && (
          <section>
            <h3 className="t-title mt-6">Zusammen mit</h3>
            <ul className="mt-1">
              {companions.map((u) => (
                <li key={u.id} className="flex min-h-14 items-center gap-3">
                  <Avatar user={u} />
                  <span className="t-body-strong min-w-0 flex-1 truncate">{u.id === world.me.id ? 'Dir' : u.name}</span>
                  {u.id === world.me.id && (
                    <button type="button" onClick={() => void run(leaveActivity(activity.id), 'Du bist nicht mehr genannt.')} className="t-meta-strong h-11 px-2 text-ink-2 active:opacity-60">
                      Mich entfernen
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {mine && (
          <div className="mt-6 flex gap-2">
            <Button icon={<PencilSimple size={20} aria-hidden />} onClick={() => editActivity(activity.id)}>
              Bearbeiten
            </Button>
            <Button
              icon={<Trash size={20} aria-hidden />}
              onClick={async () => {
                if (!(await confirmAction({ title: 'Eintrag löschen?', text: 'Foto, Applaus und Kommentare gehen mit.', action: 'Löschen' }))) return
                closeActivity()
                await run(deleteActivity(activity.id), 'Eintrag gelöscht.')
              }}
            >
              Löschen
            </Button>
          </div>
        )}

        {near && <Comments comments={activity.comments} onAdd={(text) => commentActivity(activity.id, text)} onDelete={deleteActivityComment} />}
      </div>
      <ReportMenu target={menu} onClose={() => setMenu(null)} />
    </Sheet>
  )
}
