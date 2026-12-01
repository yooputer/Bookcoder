import Link from 'next/link'
import { notFound } from 'next/navigation'
import Nav from '@/app/Nav'
import { createServerClient } from '@/lib/supabase/server'
import type { Note, Reflection, SummaryPage } from '@/lib/types'
import SummaryComposer from './SummaryComposer'

export default async function SummaryComposePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerClient()
  const { data: book } = await supabase.from('books').select('id, title').eq('id', id).maybeSingle()
  if (!book) notFound()

  // one summary page per book, created on first visit
  await supabase.from('summary_pages').upsert({ book_id: id }, { onConflict: 'book_id', ignoreDuplicates: true })
  const [{ data: page }, { data: notes }, { data: reflection }] = await Promise.all([
    supabase.from('summary_pages').select('*').eq('book_id', id).single(),
    supabase.from('notes').select('*').eq('book_id', id).order('page', { nullsFirst: false }).order('created_at'),
    supabase.from('reflections').select('*').eq('book_id', id).maybeSingle(),
  ])

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Link href={`/books/${id}`} className="text-sm text-neutral-500">← {book.title}</Link>
        <h1 className="mt-2 text-2xl font-bold">나만의 요약 페이지</h1>
        <p className="mt-1 text-sm text-neutral-500">보여주고 싶은 포스트잇과 답변을 고르세요. 원본을 고치면 공개 페이지에도 바로 반영돼요.</p>
        <SummaryComposer
          initial={page as SummaryPage}
          notes={(notes ?? []) as Note[]}
          reflection={reflection as Reflection | null}
        />
      </main>
    </>
  )
}
