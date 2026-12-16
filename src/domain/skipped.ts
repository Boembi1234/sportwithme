/** Spiele, bei denen ich nicht dabei war: kein Hinweis «Wie ist es ausgegangen?» mehr */
const KEY = 'sportwithme:skipped'

export function readSkipped(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

export function addSkipped(matchId: string) {
  const ids = readSkipped()
  ids.add(matchId)
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids].slice(-200)))
  } catch {
    // ignorieren
  }
}
