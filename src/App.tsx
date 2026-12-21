import { lazy, Suspense, useEffect, useState } from 'react'
import { CrewScreen } from './screens/CrewScreen'
import { FriendSheet, FriendsSheet } from './screens/Friends'
import { MatchDetail } from './screens/MatchDetail'
import { Fanzone } from './screens/Fanzone'
import { ProfileScreen } from './screens/ProfileScreen'
import { ReportSheet } from './screens/ReportSheet'
import { PlanSheet } from './screens/Plan'
import { PostSheet } from './screens/Post'
import { Reward } from './screens/Reward'
import { ShareSheet } from './screens/ShareSheet'
import { TeamFlow } from './screens/TeamFlow'
import { TeamSheet } from './screens/TeamPage'
import { TeamsSheet } from './screens/Teams'
import { DesignPanel } from './design/DesignPanel'
import { CollectionScreen } from './screens/CollectionScreen'
import { SearchSheet } from './screens/Search'
import { RecapSheet } from './screens/Recap'
import { FirstSteps } from './screens/Onboarding'
import { Tour } from './screens/Tour'
import { AccountSheet, FriendLinkSheet } from './screens/Account'
import { Welcome, shouldWelcome } from './screens/Welcome'
import { account, dataSource } from './data'
import { AppDataProvider } from './state/AppData'
import { UiProvider, useUi } from './state/Ui'
import { TabBar, type TabId } from './ui/TabBar'
import { useAppData } from './state/AppData'
import { pendingInvites } from './ui/Invitations'
import { DemoBanner } from './ui/DemoBanner'
import { OfflineBar } from './ui/OfflineBar'
import { FeedbackHost } from './ui/Feedback'

// Die Karte (MapLibre) lädt erst, wenn jemand sie öffnet
const MapScreen = lazy(() => import('./screens/MapScreen').then((m) => ({ default: m.MapScreen })))

const TABS: TabId[] = ['crew', 'fanzone', 'sammlung', 'profil']

// Frühere Tabs führen in die Fanzone
const OLD: Record<string, [TabId, 'liste' | 'karte']> = { karte: ['fanzone', 'karte'], spiele: ['fanzone', 'liste'], home: ['crew', 'liste'], team: ['profil', 'liste'] }

function readTab(): TabId {
  const raw = window.location.hash.replace('#/', '')
  if (OLD[raw]) return OLD[raw][0]
  const id = raw as TabId
  // Die Crew ist der Startscreen; «feed» hiess der Tab früher
  return TABS.includes(id) ? id : 'crew'
}

/** Tab-Leiste; das Plus braucht den Ui-Zustand und steht deshalb im Provider */
function PostButtonBar({ tab, onChange }: { tab: TabId; onChange(tab: TabId): void }) {
  const { openPost } = useUi()
  const { world } = useAppData()
  // Offene Einladungen als Zahl an Home, damit man sie auch von anderen Tabs aus sieht
  const invites = pendingInvites(world.plans).length
  const badges = { crew: { count: invites, label: invites === 1 ? '1 offene Einladung' : `${invites} offene Einladungen` } }
  return <TabBar active={tab} onChange={onChange} onPost={() => openPost()} badges={badges} />
}

/** Zuerst die Einführung, danach (ohne Konto) Mitmachen oder Umschauen */
function FirstOpen({ welcome, onWelcomeDone }: { welcome: boolean; onWelcomeDone(): void }) {
  const { tourOpen } = useUi()
  if (tourOpen) return <Tour />
  return welcome ? <Welcome onDone={onWelcomeDone} /> : null
}

export default function App() {
  const [tab, setTab] = useState<TabId>(readTab)
  const [welcome, setWelcome] = useState(() => !account && shouldWelcome())
  const [fanView, setFanView] = useState<'liste' | 'karte'>(() => OLD[window.location.hash.replace('#/', '')]?.[1] ?? 'liste')
  // Einmal geladen, bleibt die Karte eingehängt
  const [mapSeen, setMapSeen] = useState(false)
  if (fanView === 'karte' && tab === 'fanzone' && !mapSeen) setMapSeen(true)

  // Testphase: einmal pro Tag melden, dass die App offen war
  useEffect(() => {
    if (!account) return
    const key = 'sportwithme:usage-day'
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' })
    if (localStorage.getItem(key) === today) return
    dataSource.markUsageDay?.().then(
      () => localStorage.setItem(key, today),
      () => undefined,
    )
  }, [])

  useEffect(() => {
    const onHash = () => setTab(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function changeTab(next: TabId) {
    // Tabs ersetzen den Verlaufseintrag: «Zurück» soll nicht durch Tabs blättern
    window.history.replaceState(window.history.state, '', `#/${next}`)
    setTab(next)
  }

  return (
    <AppDataProvider>
      <UiProvider>
        <div className="relative mx-auto flex h-full max-w-[430px] flex-col overflow-hidden bg-ground">
          {!account && <DemoBanner />}
          <OfflineBar />
          <FeedbackHost />
          {/* Die Fanzone bleibt eingehängt, damit die Karte beim Tab-Wechsel nicht neu lädt */}
          <div className={tab === 'fanzone' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'} inert={tab !== 'fanzone'}>
            <Fanzone view={fanView} onView={setFanView} map={mapSeen ? <Suspense fallback={<div className="t-meta grid flex-1 place-items-center bg-surface text-ink-2">Karte lädt</div>}><MapScreen /></Suspense> : null} />
          </div>
          {tab === 'crew' && <CrewScreen />}
          {tab === 'sammlung' && <CollectionScreen />}
          {tab === 'profil' && <ProfileScreen />}
          <PostButtonBar tab={tab} onChange={changeTab} />
          <TeamsSheet />
          <TeamSheet />
          <TeamFlow />
          <SearchSheet />
          <RecapSheet />
          <FirstSteps />
          <MatchDetail />
          <ReportSheet />
          <ShareSheet />
          <PlanSheet />
          <PostSheet />
          <Reward />
          <FriendSheet />
          <FriendsSheet />
          <FriendLinkSheet />
          <AccountSheet />
          <DesignPanel />
          <FirstOpen welcome={welcome} onWelcomeDone={() => setWelcome(false)} />
        </div>
      </UiProvider>
    </AppDataProvider>
  )
}
