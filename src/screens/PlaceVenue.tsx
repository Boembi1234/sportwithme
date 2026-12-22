import { Check } from '@phosphor-icons/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { lookupHall, lookupTown } from '../data/hallLookup'
import { cantonAt, loadCantonShapes, metres } from '../domain/geo'
import type { HallHit } from '../domain/hallSearch'
import { placeLabel } from '../domain/place'
import type { Venue } from '../domain/types'
import type { PickerTarget } from '../map/MapPicker'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { showToast } from '../ui/Feedback'
import { Field } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

const MapPicker = lazy(() => import('../map/MapPicker').then((m) => ({ default: m.MapPicker })))

const HALL_ZOOM = 16
const TOWN_ZOOM = 14

/** Halle auf die Karte setzen oder ihren Standort korrigieren */
export function PlaceVenueSheet() {
  const { world } = useAppData()
  const { placeVenueId, closePlaceVenue } = useUi()
  // Beim Ausblenden bleibt die Halle stehen, bis das Sheet weg ist
  const [shown, setShown] = useState<Venue | null>(null)
  const venue = placeVenueId ? (world.venues.find((v) => v.id === placeVenueId) ?? null) : null
  useEffect(() => {
    if (venue && venue.id !== shown?.id) setShown(venue)
  }, [venue, shown])
  if (!shown) return null
  return <Place key={shown.id} venue={shown} open={venue !== null} onClose={closePlaceVenue} onGone={() => setShown(null)} />
}

function Place({ venue, open, onClose, onGone }: { venue: Venue; open: boolean; onClose(): void; onGone(): void }) {
  const { placeVenue } = useAppData()
  const [city, setCity] = useState(venue.city)
  const [hits, setHits] = useState<HallHit[]>([])
  const [sure, setSure] = useState(false)
  const [searching, setSearching] = useState(true)
  const [picked, setPicked] = useState<HallHit | null>(null)
  const [target, setTarget] = useState<PickerTarget | null>(venue.approx ? null : { lat: venue.lat, lng: venue.lng, zoom: HALL_ZOOM })
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null)
  /** Erst speichern, wenn die Nadel bewusst sitzt */
  const [placed, setPlaced] = useState(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')

  function choose(hit: HallHit) {
    setPicked(hit)
    setTarget({ lat: hit.lat, lng: hit.lng, zoom: HALL_ZOOM })
    setPosition({ lat: hit.lat, lng: hit.lng })
    setPlaced(true)
    setProblem('')
  }

  async function search(town: string, live: () => boolean) {
    setSearching(true)
    const found = await lookupHall({ name: venue.name, city: town }).catch(() => ({ sure: null, hits: [] as HallHit[] }))
    if (!live()) return
    setHits(found.hits)
    setSure(Boolean(found.sure))
    if (venue.approx && found.sure) choose(found.sure)
    else if (venue.approx) {
      const near = found.hits[0] ?? (await lookupTown(town))
      if (!live()) return
      if (near) setTarget({ lat: near.lat, lng: near.lng, zoom: TOWN_ZOOM })
    }
    setSearching(false)
  }

  useEffect(() => {
    let live = true
    void search(venue.city, () => live)
    return () => {
      live = false
    }
    // Nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Nach dem Ausblenden abräumen, damit das nächste Öffnen frisch beginnt
  useEffect(() => {
    if (open) return
    const timer = window.setTimeout(onGone, 300)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function save() {
    if (!position) return
    setSaving(true)
    setProblem('')
    try {
      // Am Kantonsrand ist die Angabe von swisstopo genauer als unsere vereinfachten Flächen
      const canton = (picked && metres(picked, position) < 50 ? picked.canton : null) ?? cantonAt(position.lat, position.lng, await loadCantonShapes())
      if (!canton) {
        setProblem('Dieser Punkt liegt ausserhalb der Schweiz.')
        setSaving(false)
        return
      }
      await placeVenue(venue.id, { ...position, canton, city: city.trim() || undefined })
      onClose()
      showToast(`${venue.name} ist auf der Karte.`)
    } catch {
      setProblem('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setSaving(false)
  }

  const asks = Boolean(venue.approx && sure && picked && placed)
  const title = !venue.approx ? 'Standort korrigieren' : asks ? 'Ist das die Halle?' : 'Wo ist die Halle?'
  const needsCity = venue.city === ''

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={title}
      footer={
        <Button variant="primary" disabled={!placed || saving || (needsCity && city.trim().length < 2)} onClick={() => void save()}>
          {saving ? 'Einen Moment …' : asks ? 'Ja, das ist sie' : 'Standort speichern'}
        </Button>
      }
    >
      <div className="px-4 pb-8">
        <h2 className="t-display">{title}</h2>
        <p className="t-body mt-1 text-ink-2">{placeLabel(venue)}</p>

        {needsCity && (
          <Field
            label="Ort"
            placeholder="z. B. Uster"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            onBlur={() => city.trim().length > 1 && void search(city.trim(), () => true)}
          />
        )}

        {hits.length > 0 && (
          <div role="group" aria-label="Vorschläge" className="mt-4">
            {hits.map((hit) => (
              <button
                key={`${hit.lat}:${hit.lng}:${hit.name}`}
                type="button"
                aria-pressed={picked === hit}
                onClick={() => choose(hit)}
                className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left active:bg-surface"
              >
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong line-clamp-2 block">{hit.name}</span>
                  <span className="t-meta block truncate text-ink-2">
                    {hit.kind}, {hit.town.split(',')[0]}
                  </span>
                </span>
                {picked === hit && <Check size={20} weight="bold" aria-hidden className="shrink-0" />}
              </button>
            ))}
          </div>
        )}

        <p className="t-meta mt-4 text-ink-2">
          {searching ? 'Wir suchen die Halle …' : asks ? 'Stimmt es nicht ganz? Schieb die Karte, bis die Nadel auf der Halle steht.' : 'Schieb die Karte, bis die Nadel auf der Halle steht.'}
        </p>
        <Suspense fallback={<div className="t-meta mt-1 grid h-80 place-items-center rounded-md bg-surface text-ink-2">Karte lädt</div>}>
          <MapPicker
            tall
            target={target}
            attribution="Hallen: © swisstopo"
            onChange={(at, moved) => {
              if (!moved) return
              setPosition(at)
              setPlaced(true)
              setProblem('')
            }}
          />
        </Suspense>
        {problem && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {problem}
          </p>
        )}
        <p className="t-meta mt-3 text-ink-2">Der Standort gilt danach für alle. Quelle der Vorschläge: ©&nbsp;swisstopo</p>
      </div>
    </Sheet>
  )
}
