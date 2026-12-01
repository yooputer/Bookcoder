import Link from 'next/link'
import Nav from '@/app/Nav'
import { createServerClient } from '@/lib/supabase/server'
import type { Book } from '@/lib/types'
import AddBook from './AddBook'
import Cover from '@/app/Cover'

export default async function LibraryPage() {
  const supabase = await createServerClient()
  const { data } = await supabase
    .from('books')
    .select('*')
    .order('status', { ascending: false }) // 'reading' before 'finished'
    .order('last_noted_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
  const books = (data ?? []) as Book[]

  return (
    <>
      <Nav />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        <AddBook />
        <section>
          <h2 className="mb-3 text-lg font-bold">내 서재</h2>
          {books.length === 0 ? (
            <p className="text-neutral-500">아직 책이 없어요. 위에서 읽고 있는 책을 검색해 추가해 보세요.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">
              {books.map((b) => (
                <li key={b.id}>
                  <Link href={`/books/${b.id}`} className="flex flex-col gap-1">
                    <Cover book={b} />
                    <span className="line-clamp-2 text-sm font-medium">{b.title}</span>
                    <span className="text-xs text-neutral-500">{b.status === 'reading' ? '읽는 중' : '다 읽음'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}
