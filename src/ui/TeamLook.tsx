import { Camera } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { shrinkPhoto } from '../domain/photo'
import type { Team } from '../domain/types'
import { useAppData } from '../state/AppData'
import { TeamBadge } from './TeamBadge'

/** Vereinsfarben zur Auswahl; dunkel genug für weisse Schrift */
export const TEAM_COLORS = ['#0F1B3D', '#9B111E', '#0B5D3B', '#1F4E9C', '#5B2A86', '#C2410C', '#1A1A1A', '#7A5C00']

/** Nach dem Beitritt: Farbe und Wappen, falls sie noch fehlen */
export function TeamLook({ team, canReplaceCrest }: { team: Team; canReplaceCrest: boolean }) {
  const { updateTeam } = useAppData()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  async function run(task: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await task()
    } catch {
      setProblem('Das hat nicht geklappt. Versuch es nochmals.')
    }
    setBusy(false)
  }
  return (
    <section className="mt-8">
      <h3 className="t-title">Welche Farbe trägt euer Team?</h3>
      <p className="t-meta mt-1 text-ink-2">Die Farbe steht auf euren Resultaten und Teilen-Bildern.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Teamfarbe">
        {TEAM_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            disabled={busy}
            aria-label={`Farbe ${c}`}
            aria-pressed={team.color === c}
            onClick={() => run(() => updateTeam(team.id, { color: team.color === c ? null : c }))}
            style={{ backgroundColor: c }}
            className={['size-11 rounded-full', team.color === c ? 'ring-2 ring-ink ring-offset-2' : ''].join(' ')}
          />
        ))}
      </div>
      {(!team.crestUrl || canReplaceCrest) && (
        <div className="mt-4 flex items-center gap-3">
          <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} size={36} />
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const chosen = e.target.files?.[0]
              e.target.value = ''
              if (chosen) await run(async () => updateTeam(team.id, { crest: await shrinkPhoto(chosen, 256) }))
            }}
          />
          <button type="button" disabled={busy} onClick={() => file.current?.click()} className="t-body-strong flex h-11 items-center gap-2">
            <Camera size={20} aria-hidden /> {team.crestUrl ? 'Anderes Wappen' : 'Wappen hochladen'}
          </button>
        </div>
      )}
      {problem && (
        <p role="alert" className="t-meta mt-2 text-accent-pressed">
          {problem}
        </p>
      )}
    </section>
  )
}
