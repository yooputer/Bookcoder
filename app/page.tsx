import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'

// Home = the book you're reading and last wrote in, so a note is 2-3 taps away.
export default async function Home() {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('books')
    .select('id')
    .eq('status', 'reading')
    .order('last_noted_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  redirect(data ? `/books/${data.id}` : '/library')
}
