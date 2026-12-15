import { useEffect, useState } from 'react'

/** Zählt einmalig von 0 auf `target` hoch; ohne `run` steht der Endwert sofort. */
export function useCountUp(target: number, run: boolean, delay = 300, duration = 600): number {
  const [value, setValue] = useState(run ? 0 : target)

  useEffect(() => {
    if (!run || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let frame = 0
    const begin = performance.now() + delay
    const tick = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - begin) / duration))
      setValue(Math.round(target * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, run, delay, duration])

  return value
}
