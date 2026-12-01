'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { BookInput } from '@/lib/kakao'
import Cover from '@/app/Cover'

export default function AddBook() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [items, setItems] = useState<BookInput[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle')
  const [manual, setManual] = useState(false)

  useEffect(() => {
    if (!q.trim()) {
      setItems([])
      setState('idle')
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setState('loading')
      try {
        const res = await fetch(`/api/books/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        if (!res.ok) throw new Error()
        setItems((await res.json()).items)
        setState('done')
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState('failed')
      }
    }, 300)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q])

  async function add(book: BookInput) {
    const { data, error } = await createClient().from('books').insert(book).select('id').single()
    if (error) return alert('책을 추가하지 못했어요')
    router.push(`/books/${data.id}`)
  }

  function addManual(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const authors = String(f.get('authors') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
    add({ title: String(f.get('title')).trim(), authors, publisher: null, isbn: null, thumbnail_url: null })
  }

  const showManual = manual || state === 'failed' || (state === 'done' && items.length === 0)

  return (
    <section className="flex flex-col gap-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="읽고 있는 책 제목을 검색하세요"
        className="input"
        type="search"
      />
      {state === 'loading' && <p className="text-sm text-neutral-500">찾는 중…</p>}
      {state === 'failed' && <p className="text-sm text-neutral-500">검색이 잠시 안 돼요. 직접 입력해서 추가할 수 있어요.</p>}
      {state === 'done' && items.length === 0 && <p className="text-sm text-neutral-500">검색 결과가 없어요.</p>}
      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {items.map((b, i) => (
            <li key={`${b.isbn}-${i}`}>
              <button onClick={() => add(b)} className="flex w-full items-center gap-3 p-2 text-left active:bg-neutral-100">
                <Cover book={b} className="!w-10 shrink-0" />
                <span className="flex flex-col">
                  <span className="font-medium">{b.title}</span>
                  <span className="text-xs text-neutral-500">{[b.authors.join(', '), b.publisher].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {showManual ? (
        <form onSubmit={addManual} className="flex flex-col gap-2 rounded-lg border border-dashed border-neutral-300 p-3">
          <p className="text-sm font-medium">직접 입력해서 추가</p>
          <input name="title" required defaultValue={q} placeholder="제목" className="input" />
          <input name="authors" placeholder="저자 (선택, 쉼표로 구분)" className="input" />
          <button className="btn-primary">추가</button>
        </form>
      ) : (
        <button onClick={() => setManual(true)} className="self-start text-sm text-neutral-500 underline">
          찾는 책이 없나요? 직접 입력
        </button>
      )}
    </section>
  )
}
