import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { AttributionControl, LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { Person } from '../ui/Avatar'
import { groupPins } from './cluster'
import { mapStyle } from './style'
import { Pin, type PinData } from './Pin'

setWorkerUrl(workerUrl)

/** Ausschnitt beim Start: Zürich bis Winterthur */
const HOME_BOUNDS: [[number, number], [number, number]] = [
  [8.4, 47.3],
  [8.8, 47.54],
]

interface Inset {
  top: number
  bottom: number
}

function fitTo(instance: MapLibreMap, pins: PinData[], padding: Inset, maxZoom = 13) {
  if (pins.length === 0) return
  const bounds = new LngLatBounds()
  for (const pin of pins) bounds.extend([pin.lng, pin.lat])
  instance.fitBounds(bounds, {
    padding: { top: padding.top + 32, bottom: padding.bottom + 32, left: 48, right: 48 },
    maxZoom,
    duration: 500,
  })
}

function mergePeople(pins: PinData[]): Person[] {
  const people = new Map<string, Person>()
  for (const pin of pins) {
    for (const person of pin.people) {
      if (!people.has(person.user.id) || person.playing) people.set(person.user.id, person)
    }
  }
  return [...people.values()].sort((a, b) => Number(b.playing) - Number(a.playing))
}

export interface MapViewHandle {
  /** Alle Pins in den sichtbaren Bereich holen */
  fitPins(): void
}

interface MapViewProps {
  ref?: Ref<MapViewHandle>
  pins: PinData[]
  selectedVenueId: string | null
  onSelect(venueId: string | null): void
  /** Von Bedienelementen verdeckte Ränder in Pixeln */
  padding: Inset
}

/** Hinweis statt Karte, wenn der Browser kein WebGL kann */
export function MapUnavailable() {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center bg-surface px-8 text-center">
      <div>
        <p className="t-body-strong">Die Karte lässt sich hier nicht anzeigen</p>
        <p className="t-meta mt-1 text-ink-2">
          Dein Browser kann kein WebGL. Schalte in den Einstellungen die Hardwarebeschleunigung ein oder öffne Sportwithme in einem anderen Browser.
        </p>
      </div>
    </div>
  )
}

export function MapView({ ref, pins, selectedVenueId, onSelect, padding }: MapViewProps) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  const markers = useRef(new globalThis.Map<string, Marker>())
  const [zoom, setZoom] = useState<number | null>(null)
  const [, setRevision] = useState(0)
  const latest = useRef({ pins, padding, onSelect, selectedVenueId })
  latest.current = { pins, padding, onSelect, selectedVenueId }
  // Wer die Karte selbst verschiebt, behält seinen Ausschnitt
  const userMoved = useRef(false)
  // Startet die App auf einem anderen Tab, ist der Container noch 0 Pixel gross
  const [visible, setVisible] = useState(false)
  const framed = useRef(false)
  // Bis die Karte steht, liegt eine ruhige Fläche darüber
  const [ready, setReady] = useState(false)
  // Ohne WebGL (z. B. Hardwarebeschleunigung aus) gibt es keine Karte, aber die App läuft weiter
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let instance: MapLibreMap
    try {
      instance = new MapLibreMap({
        container: container.current!,
        style: mapStyle,
        bounds: HOME_BOUNDS,
        fitBoundsOptions: { padding: { top: padding.top + 8, bottom: padding.bottom + 20, left: 24, right: 24 } },
        minZoom: 7,
        maxZoom: 17,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch {
      setFailed(true)
      return
    }
    instance.touchZoomRotate.disableRotation()
    // Quellen kommen aus den Kacheldaten; der Hinweis startet eingeklappt.
    instance.addControl(new AttributionControl({ compact: true, customAttribution: 'Hallen: © swisstopo' }), 'bottom-left')
    instance.once('load', () => {
      setReady(true)
      const element = container.current?.querySelector('.maplibregl-ctrl-attrib')
      element?.classList.remove('maplibregl-compact-show')
      element?.removeAttribute('open')
    })
    instance.on('click', () => latest.current.onSelect(null))
    instance.on('zoomend', () => setZoom(instance.getZoom()))
    instance.on('movestart', (event) => {
      if ('originalEvent' in event && event.originalEvent) userMoved.current = true
    })
    map.current = instance
    setZoom(instance.getZoom())
    const element = container.current!
    framed.current = element.clientHeight > 0
    const observer = new ResizeObserver(() => setVisible(element.clientWidth > 0 && element.clientHeight > 0))
    observer.observe(element)
    const registry = markers.current
    return () => {
      observer.disconnect()
      registry.clear()
      instance.remove()
      map.current = null
    }
  }, [])

  // Der Startausschnitt lässt sich erst berechnen, wenn die Karte eine Grösse hat
  useEffect(() => {
    const instance = map.current
    if (!instance || !visible || framed.current) return
    framed.current = true
    const { top, bottom } = latest.current.padding
    instance.resize()
    instance.fitBounds(HOME_BOUNDS, { padding: { top: top + 8, bottom: bottom + 20, left: 24, right: 24 }, animate: false })
  }, [visible])

  const groups = useMemo(() => (zoom === null ? [] : groupPins(pins, zoom, selectedVenueId)), [pins, zoom, selectedVenueId])

  // Marker mit den Gruppen abgleichen. Der Inhalt wird per Portal gerendert.
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const wanted = new Set(groups.map((g) => g.anchor.venueId))
    for (const [id, marker] of markers.current) {
      if (!wanted.has(id)) {
        marker.remove()
        markers.current.delete(id)
      }
    }
    for (const { anchor } of groups) {
      if (!markers.current.has(anchor.venueId)) {
        const marker = new Marker({ element: document.createElement('div'), anchor: 'center' }).setLngLat([anchor.lng, anchor.lat]).addTo(instance)
        markers.current.set(anchor.venueId, marker)
      }
    }
    setRevision((n) => n + 1)
  }, [groups])

  // Nach einem Tag- oder Filterwechsel zeigt die Karte den Startausschnitt.
  // Wird dort nicht gespielt, kommen alle Pins des Tages dazu. Wer die Karte
  // selbst verschoben hat, behält seinen Ausschnitt, solange darin ein Pin liegt.
  useEffect(() => {
    const instance = map.current
    if (!instance || !framed.current || pins.length === 0 || latest.current.selectedVenueId) return
    if (userMoved.current && pins.some((p) => instance.getBounds().contains([p.lng, p.lat]))) return
    userMoved.current = false
    const { top, bottom } = latest.current.padding
    const home = new LngLatBounds(HOME_BOUNDS[0], HOME_BOUNDS[1])
    if (pins.some((p) => home.contains([p.lng, p.lat]))) {
      instance.fitBounds(home, { padding: { top: top + 8, bottom: bottom + 20, left: 24, right: 24 }, duration: 500 })
    } else {
      for (const pin of pins) home.extend([pin.lng, pin.lat])
      instance.fitBounds(home, { padding: { top: top + 32, bottom: bottom + 32, left: 48, right: 48 }, duration: 500 })
    }
  }, [pins, visible])

  // Gewählte Halle in den freien Bereich über dem Sheet holen
  useEffect(() => {
    const instance = map.current
    const pin = latest.current.pins.find((p) => p.venueId === selectedVenueId)
    if (!instance || !pin || !framed.current) return
    instance.easeTo({
      center: [pin.lng, pin.lat],
      zoom: Math.max(instance.getZoom(), 11),
      padding: { top: padding.top, bottom: padding.bottom, left: 0, right: 0 },
      duration: 500,
    })
    // Nur auf Auswahl und Sheet-Höhe reagieren, nicht auf jede Änderung der Liste
  }, [selectedVenueId, padding.top, padding.bottom])

  useImperativeHandle(ref, () => ({
    fitPins() {
      if (!map.current) return
      userMoved.current = true
      fitTo(map.current, latest.current.pins, latest.current.padding)
    },
  }))

  return (
    <>
      {/* MapLibre setzt `position: relative` auf seinen Container, darum die Hülle */}
      <div className="absolute inset-0">
        <div ref={container} className="h-full w-full" />
        {failed ? (
          <MapUnavailable />
        ) : (
          !ready && (
            <div role="status" className="t-meta absolute inset-0 grid place-items-center bg-surface text-ink-2">
              Karte lädt
            </div>
          )
        )}
      </div>
      {groups.map(({ anchor, members }) => {
        const marker = markers.current.get(anchor.venueId)
        if (!marker) return null
        const single = members.length === 1
        const selected = single && anchor.venueId === selectedVenueId
        const people = mergePeople(members)
        const count = members.reduce((sum, m) => sum + m.count, 0)
        const games = count === 1 ? '1 Spiel' : `${count} Spiele`
        const element = marker.getElement()
        // Gewählte und Pins mit Freunden liegen oben
        element.style.zIndex = selected ? '3' : people.length > 0 ? '2' : '1'
        return createPortal(
          <Pin
            label={single ? `${anchor.name}, ${games}` : `${members.length} Hallen, ${games}. Antippen zum Vergrössern`}
            count={count}
            sport={anchor.sport}
            people={people}
            selected={selected}
            onSelect={() => {
              if (single) onSelect(anchor.venueId)
              else if (map.current) {
                userMoved.current = true
                fitTo(map.current, members, latest.current.padding, 15)
              }
            }}
          />,
          element,
          anchor.venueId,
        )
      })}
    </>
  )
}
