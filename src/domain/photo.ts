/** Längste Seite eines Fotos im Spielbericht, in Pixeln */
export const PHOTO_MAX = 1280

/** Verkleinert ein Foto vom Gerät und liefert es als JPEG-Data-URL */
export async function shrinkPhoto(file: Blob, max = PHOTO_MAX): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}
