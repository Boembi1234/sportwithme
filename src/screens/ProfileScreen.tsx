import { ArrowLeft, GearSix } from '@phosphor-icons/react'
import { account } from '../data'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { PlayerProfile } from '../ui/PlayerProfile'

/** Mein Profil: Spielerkarte zuerst, Einstellungen über das Zahnrad */
export function ProfileScreen() {
  const { world, reset } = useAppData()
  const { openAccount, openTeamFlow, openMatch } = useUi()

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-2 pt-2">
        <a href="#/crew" aria-label="Zurück zu Home" className="grid size-11 place-items-center rounded-full active:bg-surface">
          <ArrowLeft size={24} aria-hidden />
        </a>
        <button type="button" onClick={openAccount} aria-label="Einstellungen" className="grid size-11 place-items-center rounded-full active:bg-surface">
          <GearSix size={24} aria-hidden />
        </button>
      </div>

      <div className="pt-2">
        <PlayerProfile world={world} user={world.me} onOpenMatch={openMatch} onOpenTeam={(teamId) => openTeamFlow({ teamId })} />
      </div>

      <div className="mt-8 px-4">
        <Button onClick={() => openTeamFlow({ teamId: null })}>Team hinzufügen</Button>
      </div>

      {!account && (
        <div className="mt-8 border-t border-line px-4 pb-8 pt-6">
          <p className="t-meta text-ink-2">Du siehst die Demo mit Beispielfreunden. Was du hier tust, bleibt auf diesem Gerät.</p>
          <Button variant="quiet" className="mt-2" onClick={() => reset()}>
            Demo zurücksetzen
          </Button>
        </div>
      )}
      <div className="h-8" />
    </div>
  )
}
