/** Teilen-Menü des Geräts, sonst in die Zwischenablage. Gibt einen Hinweis für den Screen zurück. */
export async function shareLink(text: string, url: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url })
      return ''
    }
  } catch {
    return ''
  }
  const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(
    () => true,
    () => false,
  )
  return copied ? 'Link kopiert.' : url
}
