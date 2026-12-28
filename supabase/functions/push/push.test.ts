import { afterEach, describe, expect, it, vi } from 'vitest'
import { handle } from './handler'
import { createKeyPair, encrypt, fromBase64Url, toBase64Url, vapid } from './webPush'

async function phone() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  return {
    pair,
    device: {
      endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
      p256dh: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))),
      auth: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
    },
  }
}
type Phone = Awaited<ReturnType<typeof phone>>

/** Entschlüsselt wie ein Handy */
async function read(body: Uint8Array<ArrayBuffer>, { pair, device }: Phone): Promise<string> {
  const bytes = (s: string) => new TextEncoder().encode(s)
  const hkdf = async (secret: BufferSource, salt: BufferSource, info: BufferSource, n: number) =>
    crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), n * 8)
  const salt = body.slice(0, 16)
  const sender = body.slice(21, 86)
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', sender, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256)
  const secret = await hkdf(shared, fromBase64Url(device.auth), new Uint8Array([...bytes('WebPush: info\0'), ...fromBase64Url(device.p256dh), ...sender]), 32)
  const key = await crypto.subtle.importKey('raw', await hkdf(secret, salt, bytes('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt'])
  const open = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hkdf(secret, salt, bytes('Content-Encoding: nonce\0'), 12) }, key, body.slice(86)))
  expect(open.at(-1)).toBe(2)
  return new TextDecoder().decode(open.slice(0, -1))
}

describe('Web-Push', () => {
  it('verschlüsselt so, dass nur das Gerät es lesen kann', async () => {
    const one = await phone()
    expect(await read(await encrypt('Grüezi «Luca»', one.device), one)).toBe('Grüezi «Luca»')
    await expect(read(await encrypt('geheim', one.device), await phone())).rejects.toThrow()
  })

  it('weist den Absender mit einer gültigen Unterschrift aus', async () => {
    const keys = await createKeyPair()
    const header = await vapid('https://web.push.apple.com/xyz', keys, 'https://example.ch', 1_000_000)
    const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(header)!
    const [head, claims, signature] = token.split('.')
    expect(JSON.parse(new TextDecoder().decode(fromBase64Url(claims)))).toEqual({ aud: 'https://web.push.apple.com', exp: 1000 + 43200, sub: 'https://example.ch' })
    const verify = await crypto.subtle.importKey('raw', fromBase64Url(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verify, fromBase64Url(signature), new TextEncoder().encode(`${head}.${claims}`))).toBe(true)
  })
})

describe('Funktion «push»', () => {
  afterEach(() => void vi.restoreAllMocks())
  const post = () => new Request('https://x/functions/v1/push', { method: 'POST', body: '{"action":"tick"}' })

  async function run(jobs: unknown[], answer: (url: string) => number) {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const keys = await createKeyPair()
    const calls: { url: string; init: RequestInit }[] = []
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      if (url.endsWith('push_key_pair')) return Response.json(keys)
      if (url.endsWith('push_take')) return Response.json(jobs)
      if (url.endsWith('push_report')) return new Response(null, { status: 204 })
      return new Response(null, { status: answer(url) })
    }) as typeof fetch
    const response = await handle(post(), { url: 'https://db', key: 'k', site: 'https://example.ch', fetch: fake })
    return { calls, body: await response.json(), report: calls.find((c) => c.url.endsWith('push_report')) }
  }

  it('verschickt lesbar und meldet verschwundene Geräte', async () => {
    const good = await phone()
    const old = { ...(await phone()).device, endpoint: 'https://web.push.apple.com/alt' }
    const items = [{ ref: 'c:1', who: 'Luca B', result: '2. Rang', what: 'Hallenschwinget' }]
    const { calls, body, report } = await run([{ ids: [1], kind: 'result', tag: 'result', items, devices: [good.device, old] }], (url) => (url.includes('apple') ? 410 : 201))
    expect(body).toEqual({ ok: true, sent: 1 })
    const sent = calls.find((c) => c.url === good.device.endpoint)!
    expect(JSON.parse(await read(sent.init.body as Uint8Array<ArrayBuffer>, good))).toEqual({ title: 'Luca: 2. Rang', body: 'Hallenschwinget', url: '/wettkampf/1', tag: 'result' })
    expect(JSON.parse(report!.init.body as string)).toEqual({ gone: [old.endpoint], failed: [] })
  })

  it('versucht es später nochmals, wenn kein Gerät erreichbar war', async () => {
    const { report } = await run([{ ids: [4, 5], kind: 'hello', tag: 'hello', items: [{}], devices: [(await phone()).device] }], () => 503)
    expect(JSON.parse(report!.init.body as string)).toEqual({ gone: [], failed: [4, 5] })
  })

  it('schickt nichts an fremde Adressen', async () => {
    const { calls } = await run([{ ids: [1], kind: 'hello', tag: 'hello', items: [{}], devices: [{ ...(await phone()).device, endpoint: 'https://fcm.googleapis.com.example.com/x' }] }], () => 200)
    expect(calls.some((c) => c.url.includes('example.com'))).toBe(false)
  })
})
