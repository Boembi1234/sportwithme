/**
 * Web-Push ohne Bibliothek: Inhalt verschlüsseln (RFC 8291, aes128gcm) und den
 * Absender ausweisen (VAPID, RFC 8292). Der Push-Dienst von Apple oder Google
 * sieht nur, dass etwas kommt, nicht was.
 */
export interface Device {
  endpoint: string
  /** Öffentlicher Schlüssel des Geräts, base64url */
  p256dh: string
  /** Geheimnis des Geräts, base64url */
  auth: string
}

export interface KeyPair {
  /** Öffentlicher Schlüssel, 65 Bytes roh, base64url */
  public: string
  private: JsonWebKey
}

type Bytes = Uint8Array<ArrayBuffer>

const CURVE = { name: 'ECDH', namedCurve: 'P-256' }
const SIGN = { name: 'ECDSA', namedCurve: 'P-256' }
const text = (s: string): Bytes => new TextEncoder().encode(s)

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function fromBase64Url(value: string): Bytes {
  const raw = atob(value.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

async function hkdf(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

export async function createKeyPair(): Promise<KeyPair> {
  const pair = (await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify'])) as CryptoKeyPair
  return { public: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))), private: await crypto.subtle.exportKey('jwk', pair.privateKey) }
}

export async function encrypt(message: string, device: Device): Promise<Bytes> {
  const theirs = fromBase64Url(device.p256dh)
  const own = (await crypto.subtle.generateKey(CURVE, true, ['deriveBits'])) as CryptoKeyPair
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, CURVE, false, []) }, own.privateKey, 256))
  const secret = await hkdf(shared, fromBase64Url(device.auth), concat(text('WebPush: info\0'), theirs, ours), 32)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', await hkdf(secret, salt, text('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await hkdf(secret, salt, text('Content-Encoding: nonce\0'), 12)
  // Ein einziger Block, die 2 markiert den letzten
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, concat(text(message), new Uint8Array([2]))))
  return concat(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, sealed)
}

/** Ausweis für einen Push-Dienst, gültig zwölf Stunden */
export async function vapid(endpoint: string, keys: KeyPair, subject: string, now = Date.now()): Promise<string> {
  const part = (value: unknown) => toBase64Url(text(JSON.stringify(value)))
  const claim = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`
  const key = await crypto.subtle.importKey('jwk', keys.private, SIGN, false, ['sign'])
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(claim)))
  return `vapid t=${claim}.${toBase64Url(signature)}, k=${keys.public}`
}
