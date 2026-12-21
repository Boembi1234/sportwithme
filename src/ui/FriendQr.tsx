import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { useAppData } from '../state/AppData'
import { Avatar } from './Avatar'

/**
 * Persönlicher QR-Code für Treffen vor Ort: Der andere scannt ihn mit der
 * Kamera seines Handys und landet direkt auf der Einladung.
 */
export function FriendQr({ url }: { url: string }) {
  const { world } = useAppData()
  const [image, setImage] = useState('')
  useEffect(() => {
    let live = true
    void QRCode.toDataURL(url, { margin: 1, width: 560, errorCorrectionLevel: 'M', color: { dark: '#0c3b2e', light: '#ffffff' } }).then(
      (data) => live && setImage(data),
    )
    return () => {
      live = false
    }
  }, [url])
  return (
    <div className="card mt-4 flex flex-col items-center p-5 text-center">
      <div className="flex items-center gap-2">
        <Avatar user={world.me} link={false} />
        <span className="t-body-strong">{world.me.name}</span>
      </div>
      <div className="mt-4 aspect-square w-full max-w-64">
        {image && <img src={image} alt={`QR-Code: Einladung von ${world.me.name}`} className="size-full" draggable={false} />}
      </div>
      <p className="t-body mt-4">Lass deinen Freund den Code mit der Kamera seines Handys scannen.</p>
      <p className="t-meta mt-1 text-ink-2">Er landet direkt bei dir und ihr seid verbunden. Hat er noch kein Konto, legt er zuerst eins an.</p>
    </div>
  )
}
