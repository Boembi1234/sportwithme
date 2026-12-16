// Vorschau für geteilte Spiel-Links: WhatsApp, iMessage und Co. lesen kein
// JavaScript. Diese Funktion setzt Titel und Beschreibung des Spiels in die
// ausgelieferte Seite. Sie liest nur öffentliche Stammdaten.
import type { Config, Context } from '@netlify/edge-functions'

const URL = 'https://hkbvawepjbmgpghdtaro.supabase.co/rest/v1'
const KEY = 'sb_publishable_OEpcFOKTA4XGtFkCdgmblw_VKTtnmA7'

async function get<T>(path: string): Promise<T[]> {
  const res = await fetch(`${URL}/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
  return res.ok ? res.json() : []
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export default async (request: Request, context: Context) => {
  const id = decodeURIComponent(new globalThis.URL(request.url).pathname.split('/')[2] ?? '')
  const response = await context.next()
  if (!id || !response.headers.get('content-type')?.includes('text/html')) return response
  try {
    const [m] = await get<Record<string, string | number | null>>(
      `matches?id=eq.${encodeURIComponent(id)}&select=home_team_id,away_team_id,venue_id,start_at,result_home,result_away`,
    )
    if (!m) return response
    const [teams, venues] = await Promise.all([
      get<{ id: string; name: string; label: string | null }>(`teams?id=in.(${encodeURIComponent(String(m.home_team_id))},${encodeURIComponent(String(m.away_team_id))})&select=id,name,label`),
      get<{ name: string; city: string }>(`venues?id=eq.${encodeURIComponent(String(m.venue_id))}&select=name,city`),
    ])
    const name = (tid: unknown) => {
      const t = teams.find((x) => x.id === tid)
      return t ? [t.name, t.label].filter(Boolean).join(' ') : ''
    }
    const start = new Date(String(m.start_at))
    const when = start.toLocaleString('de-CH', { timeZone: 'Europe/Zurich', weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    const score = m.result_home != null && m.result_away != null ? ` ${m.result_home}:${m.result_away}` : ''
    const title = `${name(m.home_team_id)} gegen ${name(m.away_team_id)}${score}`
    const v = venues[0]
    const description = `${when}${v ? `, ${v.name}, ${v.city}` : ''}. Komm mit und sammle die Halle auf Sportwithme.`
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

export const config: Config = { path: '/spiel/*' }
