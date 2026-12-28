import { account } from './data'
import { supabase } from './data/supabase'
import type { PushTopic } from './domain/pushText'

/**
 * Mitteilungen auf diesem Gerät.
 * - `install`: iPhone im Browser. Apple erlaubt Mitteilungen nur für Apps auf
 *   dem Home-Bildschirm
 * - `blocked`: in den Einstellungen des Handys oder Browsers gesperrt
 */
export type PushState = 'on' | 'off' | 'install' | 'blocked' | 'unsupported'

/** Für welches Konto dieses Gerät angemeldet ist */
const DEVICE_KEY = 'sportwithme:push'

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function pushState(): PushState {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return isApple() && !isInstalled() ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && account && localStorage.getItem(DEVICE_KEY) === account.id ? 'on' : 'off'
}

function within<T>(work: Promise<T>, ms: number): Promise<T> {
  return Promise.race([work, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])
}

function toBytes(key: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) => {
  const own = a ? new Uint8Array(a) : null
  return Boolean(own && own.length === b.length && own.every((v, i) => v === b[i]))
}

/** Was abgestellt ist, und der Schlüssel zum Anmelden */
async function myPush(): Promise<{ key: string | null; off: PushTopic[] }> {
  const { data, error } = await supabase.rpc('my_push')
  if (error) throw error
  return data as { key: string | null; off: PushTopic[] }
}

export const pushOff = async (): Promise<PushTopic[]> => (await myPush()).off

export async function setPushOff(topics: PushTopic[]) {
  const { error } = await supabase.rpc('set_push_off', { in_topics: topics })
  if (error) throw error
}

async function connect() {
  const { key } = await myPush()
  if (!key) throw new Error('Mitteilungen sind noch nicht bereit')
  const bytes = toBytes(key)
  const registration = await within(navigator.serviceWorker.ready, 10_000)
  let subscription = await registration.pushManager.getSubscription()
  if (subscription && !sameKey(subscription.options.applicationServerKey, bytes)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await within(registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }), 20_000)
  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_device', { in_endpoint: endpoint, in_p256dh: keys!.p256dh, in_auth: keys!.auth })
  if (error) throw error
  localStorage.setItem(DEVICE_KEY, account!.id)
}

/** Fragt das Handy um Erlaubnis; muss direkt aus einem Antippen kommen */
export async function enablePush(): Promise<PushState> {
  const answer = await Notification.requestPermission()
  if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'off'
  await connect()
  // Die Begrüssung soll gleich kommen, nicht erst mit dem Zeitplan
  void supabase.functions.invoke('push', { body: { action: 'tick' } }).catch(() => undefined)
  return 'on'
}

/** Dieses Gerät abmelden; auch beim Abmelden vom Konto, sonst liest die nächste Person mit */
export async function disablePush() {
  if (localStorage.getItem(DEVICE_KEY) === null) return
  localStorage.removeItem(DEVICE_KEY)
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  await Promise.allSettled([within(Promise.resolve(supabase.rpc('drop_push_device', { in_endpoint: subscription.endpoint })), 5_000), subscription.unsubscribe()])
}

/** Bei jedem Start: Die Adresse eines Geräts kann wechseln, und so bleibt es bekannt */
export async function refreshPush() {
  if (pushState() === 'on') await connect().catch(() => undefined)
}

/** Angetippte Mitteilung, während die App schon offen ist */
export function onPushOpen(open: (path: string) => void): () => void {
  if (!('serviceWorker' in navigator)) return () => undefined
  const listen = (event: MessageEvent) => {
    if (event.data?.type === 'open' && typeof event.data.url === 'string') open(event.data.url)
  }
  navigator.serviceWorker.addEventListener('message', listen)
  return () => navigator.serviceWorker.removeEventListener('message', listen)
}
