import { useEffect, useRef, useState } from 'react'

type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorClass = { new (opts: { formats: string[] }): Detector; getSupportedFormats?(): Promise<string[]> }

/**
 * Kamera im Bild, liest QR-Codes. Nutzt den eingebauten Leser des Browsers,
 * wo es ihn gibt (Android), sonst jsQR (iPhone).
 */
export function QrScanner({ onResult }: { onResult: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const done = useRef(onResult)
  done.current = onResult

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let stopped = false

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setProblem('Dieser Browser kann die Kamera nicht öffnen. Scanne den Code mit der Kamera-App deines Handys.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      } catch {
        setProblem('Sportwithme darf die Kamera nicht nutzen. Erlaube sie in den Einstellungen deines Browsers oder scanne mit der Kamera-App.')
        return
      }
      if (stopped || !video.current) return stream.getTracks().forEach((t) => t.stop())
      video.current.srcObject = stream
      await video.current.play().catch(() => undefined)

      const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector
      const formats = Native ? await Native.getSupportedFormats?.().catch(() => []) : []
      const native = Native && formats?.includes('qr_code') ? new Native({ formats: ['qr_code'] }) : null
      const jsQR = native ? null : (await import('jsqr')).default
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })

      const tick = async () => {
        if (stopped) return
        const v = video.current
        if (v && v.readyState >= 2 && v.videoWidth) {
          let text: string | undefined
          if (native) {
            text = (await native.detect(v).catch(() => []))[0]?.rawValue
          } else if (jsQR && ctx) {
            // Verkleinert lesen: schneller und für einen Code auf einem Handy genug
            const scale = Math.min(1, 640 / v.videoWidth)
            canvas.width = Math.round(v.videoWidth * scale)
            canvas.height = Math.round(v.videoHeight * scale)
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            text = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data
          }
          if (text && !stopped) {
            stopped = true
            navigator.vibrate?.(30)
            done.current(text)
            return
          }
        }
        timer = window.setTimeout(tick, 150)
      }
      void tick()
    }

    void start()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  if (problem) return <p className="t-body py-8 text-center text-ink-2">{problem}</p>

  return (
    <div className="relative aspect-square w-full max-w-64 overflow-hidden rounded-md bg-ink">
      <video ref={video} className="size-full object-cover" playsInline muted aria-label="Kamerabild" />
      {/* Sucher: zeigt, wohin der Code gehört */}
      <div className="pointer-events-none absolute inset-8 rounded-md border-2 border-white/90" aria-hidden />
    </div>
  )
}
