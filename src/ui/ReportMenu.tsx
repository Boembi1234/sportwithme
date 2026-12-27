import { Flag, Prohibit } from '@phosphor-icons/react'
import { useState } from 'react'
import type { FlagTarget, User } from '../domain/types'
import { useAppData } from '../state/AppData'
import { confirmAction } from './Feedback'
import { Sheet } from './Sheet'

/** Was gemeldet oder wer blockiert wird, aus dem ⋯-Menü */
export interface MenuTarget {
  user: User
  type: FlagTarget
  id: string
}

const WORD: Record<FlagTarget, { label: string; the: string }> = {
  report: { label: 'Beitrag', the: 'den Beitrag' },
  check_in: { label: 'Beitrag', the: 'den Beitrag' },
  activity: { label: 'Beitrag', the: 'den Beitrag' },
  comment: { label: 'Kommentar', the: 'den Kommentar' },
  profile: { label: 'Profil', the: 'das Profil' },
}
const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

/** Melden oder Blockieren, als kleines Sheet */
export function ReportMenu({ target, onClose }: { target: MenuTarget | null; onClose(): void }) {
  const { reportContent, block } = useAppData()
  const [done, setDone] = useState(false)
  const [problem, setProblem] = useState('')
  const word = WORD[target?.type ?? 'report']
  const first = target?.user.name.split(' ')[0] ?? ''
  const close = () => {
    setDone(false)
    setProblem('')
    onClose()
  }
  const run = (task: () => Promise<void>) => {
    setProblem('')
    task().catch(() => setProblem(FAILED))
  }
  return (
    <Sheet open={target !== null} onClose={close} label={word.label}>
      <div className="px-4 pb-8">
        {done ? (
          <p role="status" className="t-body">
            Danke. Wir schauen uns {word.the} an.
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  if (!target) return
                  await reportContent(target.type, target.id)
                  setDone(true)
                })
              }
              className="t-body flex h-12 w-full items-center gap-3 border-b border-line text-left active:bg-surface"
            >
              <Flag size={20} aria-hidden /> {word.label} melden
            </button>
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  if (!target) return
                  const text = 'Ihr seht einander danach nicht mehr, und die Freundschaft endet.'
                  if (!(await confirmAction({ title: `${first} blockieren?`, text, action: 'Blockieren' }))) return
                  await block(target.user.id, true)
                  close()
                })
              }
              className="t-body flex h-12 w-full items-center gap-3 text-left active:bg-surface"
            >
              <Prohibit size={20} aria-hidden /> {first} blockieren
            </button>
            {problem && (
              <p role="alert" className="t-meta mt-2 text-fan-text">
                {problem}
              </p>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
