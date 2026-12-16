import { createAvatar } from '@dicebear/core'
import * as notionists from '@dicebear/notionists'

const cache = new Map<string, string>()

/** Gedämpfte Hintergründe, damit sich Gesichter auch bei 24 px unterscheiden */
const BACKGROUNDS = ['dfe7f2', 'e6efe4', 'f2e6dc', 'ece4f0', 'f3ecd2', 'dcecec', 'f0dfe3', 'e4e6ea']

/** Feste Farbe pro Person, aus der ID abgeleitet */
function backgroundFor(seed: string): string {
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return BACKGROUNDS[hash % BACKGROUNDS.length]
}

/**
 * Gezeichnetes Gesicht für alle ohne eigenes Foto (Stil «Notionists», CC0).
 * Gleiche Person, gleiches Gesicht: der Seed ist die Nutzer-ID.
 */
export function avatarArt(seed: string): string {
  let uri = cache.get(seed)
  if (!uri) {
    uri = createAvatar(notionists, { seed, size: 128, backgroundColor: [backgroundFor(seed)] }).toDataUri()
    cache.set(seed, uri)
  }
  return uri
}
