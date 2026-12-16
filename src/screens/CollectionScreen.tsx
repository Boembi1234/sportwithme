import { t } from '../i18n'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Collection } from '../ui/Collection'
import { Screen } from '../ui/Screen'

/** Tab «Sammlung»: der Groundhopping-Pass mit Zielen, Karte, Stempeln und Abzeichen */
export function CollectionScreen() {
  const { world } = useAppData()
  const { openMatch } = useUi()
  return (
    <Screen title={t('collection.title')}>
      <Collection world={world} user={world.me} onOpenMatch={openMatch} heading={false} goals />
      <div className="h-8" />
    </Screen>
  )
}
