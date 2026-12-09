import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const PASSWORD = 'test-password-123'

const opts = { auth: { persistSession: false, autoRefreshToken: false } }

export const admin = () => createClient(url, serviceKey, opts)
export const anon = () => createClient(url, anonKey, opts)

let seq = 0
export async function createUser(): Promise<SupabaseClient> {
  const email = `u${Date.now()}_${seq++}@test.local`
  const { error } = await admin().auth.admin.createUser({ email, password: PASSWORD, email_confirm: true })
  if (error) throw error
  const c = anon()
  const { error: e2 } = await c.auth.signInWithPassword({ email, password: PASSWORD })
  if (e2) throw e2
  return c
}

export async function addBook(c: SupabaseClient, title = '테스트 책'): Promise<string> {
  const { data, error } = await c.from('books').insert({ title }).select('id').single()
  if (error) throw error
  return data.id
}

export async function addNote(
  c: SupabaseClient,
  bookId: string,
  fields: Record<string, unknown> = { quote: 'q' },
) {
  return c
    .from('notes')
    .insert({ book_id: bookId, color: '#F7A8B8', x: 0, y: 0, w: 9, h: 18, ...fields })
    .select('id')
    .single()
}

export async function addFlag(c: SupabaseClient, bookId: string, fields: Record<string, unknown> = {}) {
  return c
    .from('flags')
    .insert({ book_id: bookId, page: 1, y: 50, ...fields })
    .select()
    .single()
}
