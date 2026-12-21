// Kalender-Abo: Der Handy-Kalender ruft /kalender/abo/<schlüssel>.ics
// regelmässig ab und bekommt die eigenen Spiele und die zum Zuschauen.
// Der Schlüssel ist geheim; die Datenbank-Funktion calendar_feed gibt nur zu
// einem gültigen Schlüssel etwas heraus.
import type { Config } from '@netlify/edge-functions'
import { feedCalendar, feedToken, type FeedRow } from '../../src/domain/calendarFeed.ts'

const URL = 'https://hkbvawepjbmgpghdtaro.supabase.co/rest/v1'
const KEY = 'sb_publishable_OEpcFOKTA4XGtFkCdgmblw_VKTtnmA7'

export default async (request: Request) => {
  const url = new globalThis.URL(request.url)
  const token = feedToken(url.pathname)
  if (!token) return new Response('Nicht gefunden', { status: 404 })
  const res = await fetch(`${URL}/rpc/calendar_feed`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  if (!res.ok) return new Response('Kalender gerade nicht erreichbar', { status: 502 })
  const rows = (await res.json()) as FeedRow[]
  return new Response(feedCalendar(rows, url.origin, new Date()), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="sportwithme.ics"',
      // Nicht zwischenspeichern: verschobene Spiele sollen beim nächsten Abruf da sein
      'Cache-Control': 'no-store',
    },
  })
}

export const config: Config = { path: '/kalender/abo/*' }
