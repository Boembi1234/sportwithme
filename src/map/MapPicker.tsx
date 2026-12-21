import { MapPin } from '@phosphor-icons/react'
import { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { MapUnavailable } from './MapView'
import { mapStyle } from './style'

/** Kleine Karte mit fester Nadel in der Mitte: Man schiebt die Karte unter die Nadel. */
export function MapPicker({ onChange }: { onChange(position: { lat: number; lng: number }): void }) {
  const container = useRef<HTMLDivElement>(null)
  const latest = useRef(onChange)
  latest.current = onChange
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: container.current!,
        style: mapStyle,
        center: [8.65, 47.4],
        zoom: 9.5,
        minZoom: 7,
        maxZoom: 18,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch {
      setFailed(true)
      return
    }
    map.touchZoomRotate.disableRotation()
    const report = () => {
      const { lat, lng } = map.getCenter()
      latest.current({ lat, lng })
    }
    map.on('moveend', report)
    map.once('load', report)
    return () => map.remove()
  }, [])

  return (
    <div className="relative mt-1 h-60 overflow-hidden rounded-md bg-surface">
      {/* MapLibre setzt den Container auf position: relative, deshalb feste Masse */}
      <div ref={container} className="h-60 w-full" />
      {failed && <MapUnavailable />}
      {/* Die Spitze der Nadel sitzt auf der Kartenmitte */}
      {!failed && <MapPin size={40} weight="fill" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[36px] text-accent" />}
    </div>
  )
}
