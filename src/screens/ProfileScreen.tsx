import { t } from '../i18n'
import { CaretRight, ChatCircleText, GearSix, Palette, ShieldStar, UsersThree } from '@phosphor-icons/react'
import { useState } from 'react'
import { FeedbackSheet } from './FeedbackSheet'
import { account } from '../data'
import { designTool, useDesignTool } from '../design/tool'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { PlayerProfile } from '../ui/PlayerProfile'

/** Mein Profil: Spielerkarte zuerst, Einstellungen über das Zahnrad */
export function ProfileScreen() {
  const { world, reset } = useAppData()
  const { openAccount, openTeams, openMatch, openTeam, openFriends, openRecap, openPost } = useUi()
  const requests = world.friendRequests.incoming.length
  const [feedback, setFeedback] = useState(false)
  const design = useDesignTool()

  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 pt-4">
        <h1 className="t-display">{t('profile.title')}</h1>
        <button type="button" onClick={openAccount} aria-label={t('profile.settings')} className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface">
          <GearSix size={24} aria-hidden />
        </button>
      </div>

      <button type="button" onClick={openFriends} className="mt-2 flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-surface">
        <UsersThree size={24} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block">{t('profile.crew')}</span>
          <span className="t-meta block text-ink-2">
            {world.friends.length === 1 ? '1 Freund' : `${world.friends.length} Freunde`}, Ranglisten
            {requests > 0 && `, ${requests === 1 ? '1 Anfrage' : `${requests} Anfragen`}`}
          </span>
        </span>
        {requests > 0 && <span aria-hidden className="size-2 rounded-full bg-accent" />}
        <CaretRight size={18} aria-hidden className="text-ink-3" />
      </button>

      <button type="button" onClick={openTeams} className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-surface">
        <ShieldStar size={24} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block">{t('profile.teams')}</span>
          <span className="t-meta block truncate text-ink-2">
            {world.myTeams.length === 0 ? 'Noch kein Team, hier hinzufügen' : world.myTeams.map((team) => [team.name, team.label].filter(Boolean).join(' ')).join(', ')}
          </span>
        </span>
        <CaretRight size={18} aria-hidden className="text-ink-3" />
      </button>

      {/* Nur auf Geräten, die das Farb-Werkzeug über ?farben geöffnet haben */}
      {design.enabled && (
        <button type="button" onClick={designTool.open} className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-surface">
          <Palette size={24} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block">Farben ausprobieren</span>
            <span className="t-meta block text-ink-2">Nur auf diesem Gerät sichtbar</span>
          </span>
          <CaretRight size={18} aria-hidden className="text-ink-3" />
        </button>
      )}

      {account && (
        <button type="button" onClick={() => setFeedback(true)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-surface">
          <ChatCircleText size={24} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block">Feedback geben</span>
            <span className="t-meta block text-ink-2">Was fehlt, was nervt, was gefällt dir?</span>
          </span>
          <CaretRight size={18} aria-hidden className="text-ink-3" />
        </button>
      )}
      {account && <FeedbackSheet open={feedback} onClose={() => setFeedback(false)} />}

      <div className="pt-2">
        <PlayerProfile world={world} user={world.me} onOpenMatch={openMatch} onOpenTeam={openTeam} onOpenRecap={openRecap} onPost={() => openPost(undefined, 'played')} />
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
