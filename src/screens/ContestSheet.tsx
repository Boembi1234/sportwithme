import { CaretRight, DotsThree, PencilSimple, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { alsoThere, contestById } from '../domain/contests'
import { dayKey, formatDateLong } from '../domain/dates'
import { now } from '../domain/clock'
import { contestToStart } from '../domain/starts'
import type { ContestEntry } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { CheerButton, CheerList } from '../ui/Cheer'
import { Comments } from '../ui/Comments'
import { confirmAction, showToast } from '../ui/Feedback'
import { ApplauseButton } from '../ui/ReportBody'
import { ReportMenu, type MenuTarget } from '../ui/ReportMenu'
import { Sheet } from '../ui/Sheet'
import { SportGlyph } from '../ui/SportGlyph'

const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

/** Ein Wettkampf ganz: Foto, Resultat, Begleitung, Applaus und Kommentare */
export function ContestSheet() {
  const { world, applaudContest, commentContest, deleteContestComment, deleteContest, leaveContest } = useAppData()
  const { contestId, openContest, closeContest, editContest } = useUi()
  const current = contestId ? contestById(world, contestId) : null
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<ContestEntry | null>(current)
  const [menu, setMenu] = useState<MenuTarget | null>(null)
  if (current && current !== last) setLast(current)
  const contest = current ?? last
  if (!contest) return null

  const { user, sport, event, result, note, photo } = contest
  const others = alsoThere(world, contest)
  // Wer selbst gepostet hat, steht mit Resultat oben und nicht doppelt
  const companions = contest.companions.filter((u) => !others.some((c) => c.user.id === u.id))
  const mine = user.id === world.me.id
  const planned = result === ''
  const today = dayKey(contest.day) <= dayKey(now())
  const near = !user.viaTeam && !user.followed
  const run = (task: Promise<void>, done: string) =>
    task.then(
      () => showToast(done),
      () => showToast(FAILED),
    )

  return (
    <Sheet
      open={current !== null}
      onClose={closeContest}
      label={`${event} von ${mine ? 'dir' : user.name}`}
      action={
        !mine && (
          <button
            type="button"
            aria-label={`Weitere Aktionen zum Beitrag von ${user.name}`}
            onClick={() => setMenu({ user, type: 'contest', id: contest.id })}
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
              {formatDateLong(contest.day)}
              {planned && contest.start ? `, ${contest.start}` : ''}
            </p>
          </div>
        </div>
        {photo && <img src={photo} alt={`Foto von ${mine ? 'dir' : user.name.split(' ')[0]}, ${sport}`} className="-mx-4 mt-4 block w-[calc(100%+32px)] max-w-none bg-surface" />}
        <p className="t-meta-strong mt-4 flex items-center gap-2 text-ink-2">
          <SportGlyph sport={sport} size={20} aria-hidden className="shrink-0" />
          <span className="min-w-0 break-words">{sport}</span>
        </p>
        <h2 className="t-display mt-1 break-words">{planned ? event : result}</h2>
        {!planned && <p className="t-body-strong mt-1 break-words">{event}</p>}
        {note && <p className="t-body mt-2 break-words">{note}</p>}
        {planned && !mine && (
          <div className="mt-4 flex">
            <CheerButton start={contestToStart(contest)} size="large" />
          </div>
        )}
        {planned && mine && (
          <>
            {today && (
              <Button variant="primary" className="mt-4" onClick={() => editContest(contest.id)}>
                Resultat posten
              </Button>
            )}
            {contest.cheers.length === 0 && <p className="t-body mt-4 text-ink-2">Deine Freunde sehen den Wettkampf auf Home. Wer dich anfeuert, steht dann hier.</p>}
          </>
        )}
        {contest.cheers.length > 0 && (
          <section>
            <h3 className="t-title mt-6">{mine ? 'Dein Fanblock' : 'Fanblock'}</h3>
            <CheerList cheers={contest.cheers} />
          </section>
        )}
        {!planned && (
          <div className="mt-2">
            <ApplauseButton
              state={{ count: contest.applause, mine: contest.applaudedByMe, people: contest.applauders }}
              onToggle={(on) => void applaudContest(contest.id, on).catch(() => showToast(FAILED))}
            />
          </div>
        )}

        {others.length > 0 && (
          <section>
            <h3 className="t-title mt-6">Am selben Wettkampf</h3>
            <ul className="mt-1">
              {others.map((c) => (
                <li key={c.id} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => openContest(c.id)} className="flex min-h-16 w-full items-center gap-3 py-2 text-left active:bg-surface">
                    <Avatar user={c.user} link={false} />
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block truncate">{c.user.id === world.me.id ? 'Du' : c.user.name}</span>
                      <span className="t-meta block truncate text-ink-2">{c.result}</span>
                    </span>
                    <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {companions.length > 0 && (
          <section>
            <h3 className="t-title mt-6">Auch dabei</h3>
            <ul className="mt-1">
              {companions.map((u) => (
                <li key={u.id} className="flex min-h-14 items-center gap-3">
                  <Avatar user={u} />
                  <span className="t-body-strong min-w-0 flex-1 truncate">{u.id === world.me.id ? 'Du' : u.name}</span>
                  {u.id === world.me.id && (
                    <button type="button" onClick={() => void run(leaveContest(contest.id), 'Du bist nicht mehr genannt.')} className="t-meta-strong h-11 px-2 text-ink-2 active:opacity-60">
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
            <Button icon={<PencilSimple size={20} aria-hidden />} onClick={() => editContest(contest.id, planned ? 'plan' : 'contest')}>
              Bearbeiten
            </Button>
            <Button
              icon={<Trash size={20} aria-hidden />}
              onClick={async () => {
                if (!(await confirmAction({ title: 'Wettkampf löschen?', text: planned ? 'Deine Freunde sehen ihn dann nicht mehr.' : 'Foto, Applaus und Kommentare gehen mit.', action: 'Löschen' }))) return
                closeContest()
                await run(deleteContest(contest.id), 'Wettkampf gelöscht.')
              }}
            >
              Löschen
            </Button>
          </div>
        )}

        {near && !planned && <Comments comments={contest.comments} onAdd={(text) => commentContest(contest.id, text)} onDelete={deleteContestComment} />}
      </div>
      <ReportMenu target={menu} onClose={() => setMenu(null)} />
    </Sheet>
  )
}
