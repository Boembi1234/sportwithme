import { CaretRight, Check, PaperPlaneTilt, X } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { answerText, dueInvites } from '../domain/invites'
import { comingText, sentPlans, tally } from '../domain/outgoing'
import type { InvitationStatus, User } from '../domain/types'
import type { Plan } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { showToast } from './Feedback'
import { Sheet } from './Sheet'

const firstName = (user: User) => user.name.split(' ')[0]

/** Einladungen an mich ohne Antwort; dieselben zählt die Zahl am Home-Tab */
export function pendingInvites(plans: Plan[]): Plan[] {
  return dueInvites(plans, now())
}

/** Zwei Antworten, wie bei einer Anfrage: Zusagen oder Absagen */
export function InviteAnswers({ plan }: { plan: Plan }) {
  const { answerInvitation } = useAppData()
  const [busy, setBusy] = useState(false)
  const before = plan.mine === 'organizer' ? 'open' : plan.mine

  async function answer(status: InvitationStatus) {
    setBusy(true)
    try {
      await answerInvitation(plan.info.match.id, plan.organizer.id, status)
      showToast(answerText(status, firstName(plan.organizer)), () => {
        void answerInvitation(plan.info.match.id, plan.organizer.id, before)
      })
    } catch {
      showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setBusy(false)
  }

  return (
    <div className="flex gap-2">
      <Button variant="primary" disabled={busy} onClick={() => answer('going')}>
        Zusagen
      </Button>
      <Button variant="secondary" disabled={busy} onClick={() => answer('declined')}>
        Absagen
      </Button>
    </div>
  )
}

/** Wer meine Einladung angenommen hat: Häkchen, abgesagt: Kreuz und blass, offen: ohne Zeichen */
export function SentFaces({ plan }: { plan: Plan }) {
  const t = tally(plan)
  const people = [
    ...t.going.map((user) => ({ user, mark: 'yes' as const })),
    ...t.open.map((user) => ({ user, mark: null })),
    ...t.declined.map((user) => ({ user, mark: 'no' as const })),
  ]
  return (
    <ul className="flex flex-wrap gap-x-2 gap-y-3">
      {people.map(({ user, mark }) => (
        <li key={user.id} className="flex w-12 flex-col items-center">
          <span className="relative">
            <span className={mark === 'no' ? 'block opacity-40' : 'block'}>
              <Avatar user={user} />
            </span>
            {mark && (
              <span
                className={[
                  'absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full text-paper ring-2 ring-paper',
                  mark === 'yes' ? 'bg-fan' : 'bg-ink-3',
                ].join(' ')}
              >
                {mark === 'yes' ? <Check size={10} weight="bold" aria-hidden /> : <X size={10} weight="bold" aria-hidden />}
              </span>
            )}
          </span>
          <span className={['t-caption mt-1 w-full truncate text-center', mark === 'no' ? 'text-ink-3' : 'text-ink-2'].join(' ')}>
            {firstName(user)}
          </span>
          <span className="sr-only">{mark === 'yes' ? 'kommt' : mark === 'no' ? 'kann nicht' : 'noch keine Antwort'}</span>
        </li>
      ))}
    </ul>
  )
}

/** Kachel: eine Einladung an mich */
function ReceivedTile({ plan, onLeave }: { plan: Plan; onLeave(): void }) {
  const { openMatch } = useUi()
  const { info, organizer } = plan
  const plays = info.friendsPlaying.some((u) => u.id === organizer.id)
  const lead = plays ? `${firstName(organizer)} spielt und lädt dich ein` : `${firstName(organizer)} lädt dich ein`
  return (
    <li className="rounded-lg border border-line p-4">
      <button
        type="button"
        onClick={() => {
          onLeave()
          openMatch(info.match.id)
        }}
        className="flex w-full items-center gap-3 text-left active:opacity-70"
      >
        <Avatar user={organizer} link={false} />
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block truncate">{lead}</span>
          <span className="t-meta block truncate">
            {info.home.name} gegen {info.away.name}
          </span>
          <span className="t-meta block text-ink-2">
            {formatDateShort(info.start)}, {formatTime(info.start)}
          </span>
        </span>
      </button>
      <div className="mt-3">
        <InviteAnswers plan={plan} />
      </div>
    </li>
  )
}

/** Kachel: eine Einladung von mir, mit allen Antworten */
function SentTile({ plan, onLeave }: { plan: Plan; onLeave(): void }) {
  const { openMatch } = useUi()
  const { info } = plan
  return (
    <li className="rounded-lg border border-line">
      <button
        type="button"
        onClick={() => {
          onLeave()
          openMatch(info.match.id)
        }}
        className="block w-full p-4 text-left active:bg-surface"
      >
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block truncate">
              {info.home.name} gegen {info.away.name}
            </span>
            <span className="t-meta block text-ink-2">
              {formatDateShort(info.start)}, {formatTime(info.start)}
            </span>
          </span>
          <CaretRight size={16} aria-hidden className="shrink-0 text-ink-3" />
        </span>
        <span className="mt-3 block">
          <SentFaces plan={plan} />
        </span>
        <span className="t-meta-strong mt-2 block">{comingText(plan)}</span>
      </button>
    </li>
  )
}

type Tab = 'erhalten' | 'gesendet'

/** Eine Zeile auf Home; dahinter erhaltene und gesendete Einladungen in zwei Tabs */
export function Invitations({ className = '' }: { className?: string }) {
  const { world } = useAppData()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('erhalten')
  const ids = useId()
  const received = pendingInvites(world.plans)
  const sent = sentPlans(world.plans, now())
  if (received.length === 0 && sent.length === 0) return null
  const close = () => setOpen(false)
  const meta = [received.length ? `${received.length} neu` : '', sent.length ? `${sent.length} gesendet` : ''].filter(Boolean).join(', ')

  const tabButton = (id: Tab, label: string, count: number) => (
    <button
      type="button"
      role="tab"
      id={`${ids}-${id}`}
      aria-selected={tab === id}
      aria-controls={`${ids}-panel`}
      onClick={() => setTab(id)}
      className={[
        't-body-strong flex h-12 flex-1 items-center justify-center gap-2 border-b-2',
        tab === id ? 'border-ink text-ink' : 'border-line text-ink-2',
      ].join(' ')}
    >
      {label}
      <span className="t-meta tabular">{count}</span>
    </button>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTab(received.length ? 'erhalten' : 'gesendet')
          setOpen(true)
        }}
        className={['flex min-h-16 w-full items-center gap-3 border-y border-line px-4 py-3 text-left active:bg-surface', className].join(' ')}
      >
        {received.length ? (
          <Avatar user={received[0].organizer} link={false} />
        ) : (
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-surface">
            <PaperPlaneTilt size={20} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block">Einladungen</span>
          <span className="t-meta block text-ink-2">{meta}</span>
        </span>
        {received.length > 0 && (
          <span className="t-caption grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 font-semibold text-paper tabular">
            {received.length}
          </span>
        )}
        <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
      </button>
      <Sheet open={open} onClose={close} label="Einladungen">
        <div className="pb-8">
          <h2 className="t-display px-4">Einladungen</h2>
          <div role="tablist" className="mt-3 flex px-4">
            {tabButton('erhalten', 'Erhalten', received.length)}
            {tabButton('gesendet', 'Gesendet', sent.length)}
          </div>
          <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-${tab}`} className="px-4 pt-4">
            {tab === 'erhalten' ? (
              received.length ? (
                <ul className="flex flex-col gap-3">
                  {received.map((p) => (
                    <ReceivedTile key={`${p.organizer.id}:${p.info.match.id}`} plan={p} onLeave={close} />
                  ))}
                </ul>
              ) : (
                <p className="t-body text-ink-2">Alles beantwortet.</p>
              )
            ) : sent.length ? (
              <ul className="flex flex-col gap-3">
                {sent.map((p) => (
                  <SentTile key={p.info.match.id} plan={p} onLeave={close} />
                ))}
              </ul>
            ) : (
              <p className="t-body text-ink-2">Du hast für kommende Spiele niemanden eingeladen. Im Spiel geht das mit «Mit Crew abmachen».</p>
            )}
          </div>
        </div>
      </Sheet>
    </>
  )
}
