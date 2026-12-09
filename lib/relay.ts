import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

// Phone → PC photo relay over a Supabase Realtime broadcast channel.
// Nothing is stored: the server only forwards. Broadcast messages are size-capped,
// so a photo travels as numbered base64 parts.

export type Part = { id: string; i: number; n: number; data: string }

// Private channel; RLS on realtime.messages only lets the user in the topic join it.
export const captureTopic = (userId: string, session: string) => `capture:${userId}:${session}`

export const PART_SIZE = 150_000

export function toParts(id: string, data: string, size = PART_SIZE): Part[] {
  const n = Math.max(1, Math.ceil(data.length / size))
  return Array.from({ length: n }, (_, i) => ({ id, i, n, data: data.slice(i * size, (i + 1) * size) }))
}

// Feed parts in any order; returns the whole data once the last missing part arrives.
export function collector() {
  const got = new Map<string, string[]>()
  return (p: Part): string | null => {
    const parts = got.get(p.id) ?? new Array<string>(p.n)
    parts[p.i] = p.data
    got.set(p.id, parts)
    for (let i = 0; i < p.n; i++) if (parts[i] === undefined) return null
    got.delete(p.id)
    return parts.join('')
  }
}

// ---- browser side ----

// One pairing per browser, so a phone page opened once keeps working for later captures.
export function captureSession(): string {
  const k = 'bookoder.captureSession'
  let s = localStorage.getItem(k)
  if (!s) localStorage.setItem(k, (s = crypto.randomUUID()))
  return s
}

// Pairing: the side that joins second learns about the first. Phone 'hello' {ask} makes the PC answer 'ping';
// PC 'ping' makes the phone answer a plain 'hello'.
type Handlers = { part?(p: Part): void; got?(id: string): void; hello?(p: { ask?: boolean }): void; ping?(): void }

export async function joinCapture(session: string, on: Handlers, signal: AbortSignal): Promise<{ ch: RealtimeChannel; close(): void }> {
  const sb = createClient()
  const { data } = await sb.auth.getSession()
  if (!data.session) throw new Error('login')
  await sb.realtime.setAuth(data.session.access_token)
  signal.throwIfAborted() // a cancelled join (unmount, StrictMode remount) must not touch the shared client
  const topic = captureTopic(data.session.user.id, session)
  // The browser client is shared: drop a leftover join of the same topic (remount, reopen) first.
  for (const old of sb.getChannels()) if (old.subTopic === topic) await sb.removeChannel(old)
  const ch = sb.channel(topic, { config: { private: true, broadcast: { ack: true } } })
  for (const ev of ['part', 'got', 'hello', 'ping'] as const) {
    const h = on[ev]
    if (h) ch.on('broadcast', { event: ev }, (m) => (h as (x: unknown) => void)(ev === 'got' ? m.payload.id : m.payload))
  }
  const close = () => void sb.removeChannel(ch)
  signal.addEventListener('abort', close)
  await new Promise<void>((res, rej) =>
    ch.subscribe((st) => (st === 'SUBSCRIBED' ? res() : st !== 'CLOSED' && rej(new Error(st)))),
  )
  return { ch, close }
}

export const say = (ch: RealtimeChannel, event: string, payload: object = {}) => ch.send({ type: 'broadcast', event, payload })

export function photoData(photo: HTMLCanvasElement): string {
  return photo.toDataURL('image/jpeg', 0.85).split(',')[1]
}

export async function dataPhoto(data: string): Promise<File> {
  const blob = await (await fetch(`data:image/jpeg;base64,${data}`)).blob()
  return new File([blob], 'phone.jpg', { type: 'image/jpeg' })
}
