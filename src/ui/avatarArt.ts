import { createAvatar } from '@dicebear/core'
import * as notionists from '@dicebear/notionists'

const cache = new Map<string, string>()

/**
 * Gezeichnetes Gesicht für alle ohne eigenes Foto (Stil «Notionists», CC0).
 * Gleiche Person, gleiches Gesicht: der Seed ist die Nutzer-ID.
 */
export function avatarArt(seed: string): string {
  let uri = cache.get(seed)
  if (!uri) {
    uri = createAvatar(notionists, { seed, size: 128, backgroundColor: ['f1f2f4'] }).toDataUri()
    cache.set(seed, uri)
  }
  return uri
}
