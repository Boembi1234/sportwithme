import { useEffect, useState } from 'react'
import { CrewScreen } from './screens/CrewScreen'
import { FriendSheet, FriendsSheet } from './screens/Friends'
import { MapScreen } from './screens/MapScreen'
import { MatchDetail } from './screens/MatchDetail'
import { Fanzone } from './screens/Fanzone'
import { TeamScreen } from './screens/TeamScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { ReportSheet } from './screens/ReportSheet'
import { PlanSheet } from './screens/Plan'
import { ShareSheet } from './screens/ShareSheet'
import { TeamFlow } from './screens/TeamFlow'
import { AccountSheet, FriendLinkSheet } from './screens/Account'
import { AppDataProvider } from './state/AppData'
import { UiProvider } from './state/Ui'
import { TabBar, type TabId } from './ui/TabBar'

const TABS: TabId[] = ['crew', 'fanzone', 'team', 'profil']

// Frühere Tabs führen in die Fanzone
const OLD: Record<string, [TabId, 'liste' | 'karte']> = { karte: ['fanzone', 'karte'], spiele: ['fanzone', 'liste'] }

function readTab(): TabId {
  const raw = window.location.hash.replace('#/', '')
  if (OLD[raw]) return OLD[raw][0]
  const id = raw as TabId
  // Die Crew ist der Startscreen; «feed» hiess der Tab früher
  return TABS.includes(id) ? id : 'crew'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(readTab)
  const [fanView, setFanView] = useState<'liste' | 'karte'>(() => OLD[window.location.hash.replace('#/', '')]?.[1] ?? 'liste')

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
        <div className="relative mx-auto flex h-full max-w-[430px] flex-col overflow-hidden bg-paper">
          {/* Die Fanzone bleibt eingehängt, damit die Karte beim Tab-Wechsel nicht neu lädt */}
          <div className={tab === 'fanzone' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
            <Fanzone view={fanView} onView={setFanView} map={<MapScreen />} />
          </div>
          {tab === 'team' && <TeamScreen />}
          {tab === 'crew' && <CrewScreen />}
          {tab === 'profil' && <ProfileScreen />}
          <TabBar active={tab} onChange={changeTab} />
          <TeamFlow />
          <MatchDetail />
          <ReportSheet />
          <ShareSheet />
          <PlanSheet />
          <FriendSheet />
          <FriendsSheet />
          <FriendLinkSheet />
          <AccountSheet />
        </div>
      </UiProvider>
    </AppDataProvider>
  )
}
