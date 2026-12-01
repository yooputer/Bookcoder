import Link from 'next/link'
import { notFound } from 'next/navigation'
import Nav from '@/app/Nav'
import { createServerClient } from '@/lib/supabase/server'
import type { Note, Reflection } from '@/lib/types'
import ReflectForm from './ReflectForm'

export default async function ReflectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerClient()
  const [{ data: book }, { data: reflection }, { data: notes }] = await Promise.all([
    supabase.from('books').select('id, title').eq('id', id).maybeSingle(),
    supabase.from('reflections').select('*').eq('book_id', id).maybeSingle(),
    supabase.from('notes').select('*').eq('book_id', id).order('page', { nullsFirst: false }).order('created_at'),
  ])
  if (!book) notFound()

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Link href={`/books/${id}`} className="text-sm text-neutral-500">← {book.title}</Link>
        <h1 className="mt-2 text-2xl font-bold">다 읽은 후, 내 생각 정리</h1>
        <p className="mt-1 text-sm text-neutral-500">전부 답하지 않아도 돼요. 쓰는 대로 저장돼요.</p>
        <ReflectForm bookId={id} initial={reflection as Reflection | null} notes={(notes ?? []) as Note[]} />
      </main>
    </>
  )
}
