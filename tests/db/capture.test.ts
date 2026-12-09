import { afterAll, expect, test } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { captureTopic } from '@/lib/relay'
import { createUser } from './helpers'

const clients: SupabaseClient[] = []
afterAll(async () => Promise.all(clients.map((c) => c.removeAllChannels())))

async function join(c: SupabaseClient, topic: string, onPart?: (p: unknown) => void) {
  clients.push(c)
  const { data } = await c.auth.getSession()
  await c.realtime.setAuth(data.session!.access_token)
  const ch = c.channel(topic, { config: { private: true } })
  if (onPart) ch.on('broadcast', { event: 'part' }, (m) => onPart(m.payload))
  const status = await new Promise<string>((res) => {
    ch.subscribe((s) => s !== 'CLOSED' && res(s))
    setTimeout(() => res('TIMEOUT'), 8000)
  })
  return { ch, status }
}

async function uid(c: SupabaseClient) {
  return (await c.auth.getUser()).data.user!.id
}

test('the owner relays a message between two devices on their capture channel', async () => {
  const pc = await createUser()
  const id = await uid(pc)
  const topic = captureTopic(id, 'test-session')
  let onPart: (p: unknown) => void = () => {}
  const got = new Promise((res) => (onPart = res))
  const a = await join(pc, topic, (p) => onPart(p))
  expect(a.status).toBe('SUBSCRIBED')

  // same account, second device
  const { data } = await pc.auth.getSession()
  const { createClient } = await import('@supabase/supabase-js')
  const phone = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  await phone.auth.setSession({ access_token: data.session!.access_token, refresh_token: data.session!.refresh_token })
  const b = await join(phone, topic)
  expect(b.status).toBe('SUBSCRIBED')
  await b.ch.send({ type: 'broadcast', event: 'part', payload: { hello: 1 } })
  expect(await got).toEqual({ hello: 1 })

  // and back: the device that joined first reaches the one that joined second
  const back = new Promise((res) => b.ch.on('broadcast', { event: 'got' }, (m) => res(m.payload)))
  await a.ch.send({ type: 'broadcast', event: 'got', payload: { id: 'x' } })
  expect(await Promise.race([back, new Promise((r) => setTimeout(() => r('timeout'), 5000))])).toEqual({ id: 'x' })
}, 20000)

test("another account cannot join someone's capture channel", async () => {
  const owner = await createUser()
  const other = await createUser()
  const r = await join(other, captureTopic(await uid(owner), 'test-session'))
  expect(r.status).not.toBe('SUBSCRIBED')
}, 20000)
