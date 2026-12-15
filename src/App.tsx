import { useEffect, useState } from 'react'
import { CrewScreen } from './screens/CrewScreen'
import { FriendSheet, FriendsSheet } from './screens/Friends'
import { MapScreen } from './screens/MapScreen'
import { MatchDetail } from './screens/MatchDetail'
import { MatchesScreen } from './screens/MatchesScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import { ReportSheet } from './screens/ReportSheet'
import { ShareSheet } from './screens/ShareSheet'
import { TeamFlow } from './screens/TeamFlow'
import { AccountSheet, FriendLinkSheet } from './screens/Account'
import { AppDataProvider } from './state/AppData'
import { UiProvider } from './state/Ui'
import { TabBar, type TabId } from './ui/TabBar'

const TABS: TabId[] = ['crew', 'karte', 'spiele', 'profil']

function readTab(): TabId {
  const id = window.location.hash.replace('#/', '') as TabId
  // Die Crew ist der Startscreen; «feed» hiess der Tab früher
  return TABS.includes(id) ? id : 'crew'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(readTab)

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
          {/* Die Karte bleibt eingehängt, damit sie beim Tab-Wechsel nicht neu lädt */}
          <div className={tab === 'karte' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
            <MapScreen />
          </div>
          {tab === 'spiele' && <MatchesScreen />}
          {tab === 'crew' && <CrewScreen />}
          {tab === 'profil' && <ProfileScreen />}
          <TabBar active={tab} onChange={changeTab} />
          <TeamFlow />
          <MatchDetail />
          <ReportSheet />
          <ShareSheet />
          <FriendSheet />
          <FriendsSheet />
          <FriendLinkSheet />
          <AccountSheet />
        </div>
      </UiProvider>
    </AppDataProvider>
  )
}
