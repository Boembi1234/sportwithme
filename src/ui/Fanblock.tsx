import { CaretRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { startWhenInline, type Start } from '../domain/starts'
import type { CheerEntry } from '../domain/world'
import { Murmel } from './Art'
import { AvatarStack } from './Avatar'
import { Button } from './Button'
import { CheerList } from './Cheer'
import { useOpenStart } from './NextStarts'
import { Sheet } from './Sheet'

const line = (n: number) => (n === 1 ? 'Eine Person feuert dich an' : `${n} Leute feuern dich an`)

/** Vor meinem Einsatz: wer hinter mir steht. Antippen zeigt alle Sätze */
export function Fanblock({ start, cheers, today }: { start: Start; cheers: CheerEntry[]; today: Date }) {
  const [open, setOpen] = useState(false)
  const openStart = useOpenStart()
  const quote = cheers.find((c) => c.body && c.user)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="on-dark mx-4 mt-4 block w-[calc(100%-2rem)] rounded-lg bg-ink p-4 text-left text-paper active:opacity-90">
        <span className="flex items-center gap-2">
          <span className="t-display min-w-0 flex-1">Dein Fanblock ist da</span>
          <CaretRight size={20} aria-hidden className="shrink-0 text-paper/75" />
        </span>
        <span className="t-body mt-1 block text-paper/80">
          {start.title}, {startWhenInline(start, today)}
        </span>
        {quote && (
          <span className="t-body mt-3 block break-words">
            <span className="font-semibold">{quote.user!.name.split(' ')[0]}:</span> {quote.body}
          </span>
        )}
        <span className="mt-3 flex items-center gap-2">
          <AvatarStack size={24} people={cheers.flatMap((c) => (c.user ? [{ user: c.user, playing: false }] : [])).slice(0, 3)} />
          <span className="t-meta">{line(cheers.length)}</span>
        </span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        label="Dein Fanblock"
        footer={
          <Button
            variant="primary"
            onClick={() => {
              setOpen(false)
              openStart(start)
            }}
          >
            {start.contest ? 'Zum Wettkampf' : 'Zum Spiel'}
          </Button>
        }
      >
        <div className="on-dark flex items-end justify-between gap-2 overflow-hidden bg-ink pl-4 text-paper">
          <div className="min-w-0 py-6">
            <p className="t-score">{cheers.length}</p>
            <h2 className="t-title mt-2">{cheers.length === 1 ? 'feuert dich an' : 'feuern dich an'}</h2>
            <p className="t-meta mt-1 text-paper/80">
              {start.what}, {startWhenInline(start, today)}
            </p>
          </div>
          <Murmel name="jubelt" className="-mb-4 mr-2 h-48 w-auto shrink-0" />
        </div>
        <div className="px-4 pb-8 pt-2">
          <CheerList cheers={cheers} />
        </div>
      </Sheet>
    </>
  )
}
