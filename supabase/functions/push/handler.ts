import { pushMessage, type PushItem, type PushKind } from '../../../src/domain/pushText'
import { createKeyPair, encrypt, vapid, type Device, type KeyPair } from './webPush'

/**
 * Verschickt fällige Mitteilungen. Was fällig ist, entscheidet allein die
 * Datenbank (supabase/push.sql); von aussen lässt sich nur der Anstoss geben,
 * darum braucht der Aufruf kein Konto.
 */
export interface Env {
  /** Adresse des Supabase-Projekts */
  url: string
  /** Schlüssel mit vollem Zugriff; bleibt auf dem Server */
  key: string
  /** Eigene Seite; damit weist sich der Absender beim Push-Dienst aus */
  site: string
  fetch?: typeof fetch
  now?: () => Date
}

interface Job {
  ids: number[]
  kind: PushKind
  tag: string
  items: PushItem[]
  devices: Device[] | null
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

/** Dieselbe Liste wie in save_push_device */
const SERVICES = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//

/** Eine Erinnerung von heute nützt morgen nichts mehr */
const HOURS: Partial<Record<PushKind, number>> = { start: 6, hello: 1 }

export async function handle(request: Request, env: Env): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (request.method !== 'POST') return reply({ error: 'Nur POST' }, 405)
  const call = env.fetch ?? fetch
  const now = env.now?.() ?? new Date()

  async function rpc<T>(name: string, args: object = {}): Promise<T> {
    const response = await call(`${env.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    const text = await response.text()
    if (!response.ok) throw new Error(`${name}: ${response.status} ${text.slice(0, 200)}`)
    return (text ? JSON.parse(text) : null) as T
  }

  async function send(device: Device, job: Job, keys: KeyPair): Promise<'sent' | 'gone' | 'failed'> {
    if (!SERVICES.test(device.endpoint)) return 'gone'
    try {
      const response = await call(device.endpoint, {
        method: 'POST',
        headers: {
          Authorization: await vapid(device.endpoint, keys, env.site, now.getTime()),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String((HOURS[job.kind] ?? 24) * 3600),
          Urgency: job.kind === 'result' ? 'normal' : 'high',
        },
        body: await encrypt(JSON.stringify({ ...pushMessage(job.kind, job.items, now), tag: job.tag }), device),
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      })
      await response.body?.cancel()
      if (response.ok) return 'sent'
      console.warn('push', new URL(device.endpoint).host, response.status)
      return response.status === 404 || response.status === 410 ? 'gone' : 'failed'
    } catch (error) {
      console.warn('push', (error as Error).message)
      return 'failed'
    }
  }

  try {
    let keys = await rpc<KeyPair | null>('push_key_pair')
    if (!keys) {
      const fresh = await createKeyPair()
      keys = (await rpc<KeyPair | null>('push_key_pair', { new_public: fresh.public, new_private: fresh.private }))!
    }
    const jobs = await rpc<Job[]>('push_take')
    const gone = new Set<string>()
    const failed: number[] = []
    let sent = 0
    // Zwanzig aufs Mal, damit ein grosser Matchtag die Funktion nicht erstickt
    for (let i = 0; i < jobs.length; i += 20)
      await Promise.all(
        jobs.slice(i, i + 20).map(async (job) => {
          const results = await Promise.all((job.devices ?? []).map(async (d) => ({ d, state: await send(d, job, keys) })))
          for (const { d, state } of results) if (state === 'gone') gone.add(d.endpoint)
          if (results.some((r) => r.state === 'sent')) sent += 1
          else if (results.some((r) => r.state === 'failed')) failed.push(...job.ids)
        }),
      )
    if (gone.size || failed.length) await rpc('push_report', { gone: [...gone], failed })
    return reply({ ok: true, sent })
  } catch (error) {
    console.error('push', (error as Error).message)
    return reply({ error: 'Versand fehlgeschlagen' }, 500)
  }
}
