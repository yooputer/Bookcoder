import { notFound } from 'next/navigation'
import Nav from '@/app/Nav'
import { createServerClient } from '@/lib/supabase/server'
import { DEFAULT_PALETTE } from '@/lib/palette'
import type { Book, Flag, Note } from '@/lib/types'
import BookView from './BookView'

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerClient()
  const [{ data: book }, { data: notes }, { data: settings }, { data: page }, { data: flags }] = await Promise.all([
    supabase.from('books').select('*').eq('id', id).maybeSingle(),
    supabase.from('notes').select('*').eq('book_id', id).order('created_at'),
    supabase.from('user_settings').select('palette, default_color').maybeSingle(),
    supabase.from('summary_pages').select('is_public, note_ids').eq('book_id', id).maybeSingle(),
    supabase.from('flags').select('*').eq('book_id', id).order('page'),
  ])
  if (!book) notFound()

  return (
    <>
      <Nav />
      <BookView
        book={book as Book}
        initialNotes={(notes ?? []) as Note[]}
        initialFlags={(flags ?? []) as Flag[]}
        palette={settings ?? DEFAULT_PALETTE}
        publicIds={page?.is_public ? page.note_ids : []}
      />
    </>
  )
}
