// Vorschau für geteilte Links: WhatsApp, iMessage und Co. lesen kein
// JavaScript. Diese Funktion setzt Titel und Beschreibung in die
// ausgelieferte Seite, für Spiele (/spiel), Einladungen (/i) und Teams
// (/team, /t). Die Texte baut die Datenbank-Funktion og_info; sie gibt nur
// öffentliche Angaben heraus.
import type { Config, Context } from '@netlify/edge-functions'

const URL = 'https://hkbvawepjbmgpghdtaro.supabase.co/rest/v1'
const KEY = 'sb_publishable_OEpcFOKTA4XGtFkCdgmblw_VKTtnmA7'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

async function ogInfo(path: string): Promise<{ title: string; description: string } | null> {
  const res = await fetch(`${URL}/rpc/og_info`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  })
  if (!res.ok) return null
  const rows = (await res.json()) as { title: string | null; description: string | null }[]
  const row = rows[0]
  return row?.title ? { title: row.title, description: row.description ?? '' } : null
}

export default async (request: Request, context: Context) => {
  const path = decodeURIComponent(new globalThis.URL(request.url).pathname)
  const response = await context.next()
  if (!response.headers.get('content-type')?.includes('text/html')) return response
  try {
    const info = await ogInfo(path)
    if (!info) return response
    const { title, description } = info
    const html = (await response.text())
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${esc(title)}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/, `$1${esc(description)}"`)
      .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(description)}"`)
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    return new Response(html, { status: response.status, headers })
  } catch {
    return response
  }
}

export const config: Config = { path: ['/spiel/*', '/i/*', '/team/*', '/t/*'] }
