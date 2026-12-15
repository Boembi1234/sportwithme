import { useState } from 'react'
import { MapScreen } from './screens/MapScreen'
import { AppDataProvider } from './state/AppData'
import { TabBar, type TabId } from './ui/TabBar'

export default function App() {
  const [tab] = useState<TabId>('karte')

  return (
    <AppDataProvider>
      <div className="mx-auto flex h-full max-w-[430px] flex-col bg-paper">
        <MapScreen />
        {/* Spiele, Feed und Profil folgen im nächsten Schritt */}
        <TabBar active={tab} onChange={() => {}} />
      </div>
    </AppDataProvider>
  )
}
