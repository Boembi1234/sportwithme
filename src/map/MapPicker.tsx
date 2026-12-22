import { MapPin } from '@phosphor-icons/react'
import { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { MapUnavailable } from './MapView'
import { pickerStyle } from './style'

export interface PickerTarget {
  lat: number
  lng: number
  zoom: number
}

interface MapPickerProps {
  /** `moved`: Die Person hat die Karte selbst geschoben */
  onChange(position: { lat: number; lng: number }, moved: boolean): void
  /** Dorthin springt die Karte, sobald sich das Ziel ändert */
  target?: PickerTarget | null
  attribution?: string
  tall?: boolean
}

/** Kleine Karte mit fester Nadel in der Mitte: Man schiebt die Karte unter die Nadel. */
export function MapPicker({ onChange, target, attribution, tall = false }: MapPickerProps) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  const latest = useRef(onChange)
  latest.current = onChange
  const start = useRef(target)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let own: MapLibreMap
    try {
      own = new MapLibreMap({
        container: container.current!,
        style: pickerStyle,
        center: start.current ? [start.current.lng, start.current.lat] : [8.65, 47.4],
        zoom: start.current?.zoom ?? 9.5,
        minZoom: 7,
        maxZoom: 18,
        attributionControl: { compact: true, customAttribution: attribution },
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch {
      setFailed(true)
      return
    }
    map.current = own
    own.touchZoomRotate.disableRotation()
    const report = (moved: boolean) => {
      const { lat, lng } = own.getCenter()
      latest.current({ lat, lng }, moved)
    }
    // `originalEvent` fehlt, wenn die Karte zu einem Vorschlag springt
    own.on('moveend', (e) => report(Boolean((e as { originalEvent?: unknown }).originalEvent)))
    own.on('dragend', () => report(true))
    own.once('load', () => {
      report(false)
      // Der Hinweis zu den Quellen startet eingeklappt, wie auf der grossen Karte
      const hint = container.current?.querySelector('.maplibregl-ctrl-attrib')
      hint?.classList.remove('maplibregl-compact-show')
      hint?.removeAttribute('open')
    })
    return () => {
      map.current = null
      own.remove()
    }
    // Die Karte entsteht einmal; ein neues Ziel führt sie unten nach
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (target) map.current?.jumpTo({ center: [target.lng, target.lat], zoom: target.zoom })
  }, [target])

  const height = tall ? 'h-80' : 'h-60'
  return (
    <div className={`relative mt-1 overflow-hidden rounded-md bg-surface ${height}`}>
      {/* MapLibre setzt den Container auf position: relative, deshalb feste Masse */}
      <div ref={container} className={`w-full ${height}`} />
      {failed && <MapUnavailable />}
      {/* Die Spitze der Nadel sitzt auf der Kartenmitte */}
      {!failed && <MapPin size={40} weight="fill" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[36px] text-accent" />}
    </div>
  )
}
