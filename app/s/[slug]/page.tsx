import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import Cover from '@/app/Cover'
import { inkFor } from '@/lib/palette'
import { REFLECTION_FIELDS, REFLECTION_LABELS, isAnswered } from '@/lib/reflection'
import { tagLabel } from '@/lib/tags'

type PublicSummary = {
  book: { title: string; authors: string[]; thumbnail_url: string | null }
  notes: { id: string; color: string; tag: string | null; page: number | null; quote: string | null; thought: string | null }[]
  reflection: Partial<{
    emotions: string[]
    impressive: string | null
    tell_others: string | null
    remember: string | null
    recommend: boolean | null
    recommend_to: string | null
  }>
}

export const dynamic = 'force-dynamic' // live: edits to the source notes show immediately

const load = cache(async (slug: string): Promise<PublicSummary | null> => {
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  })
  const { data, error } = await anon.rpc('get_public_summary', { p_slug: slug })
  return error ? null : (data as PublicSummary | null)
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await load((await params).slug)
  return { title: s ? `${s.book.title} — 북코더` : '북코더', robots: { index: false } }
}

export default async function PublicSummaryPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = await load((await params).slug)
  if (!s) notFound()
  const r = s.reflection
  const answers = { emotions: r.emotions ?? [], recommend: r.recommend ?? null, ...r }
  const shown = REFLECTION_FIELDS.filter(
    (f): f is 'emotions' | 'impressive' | 'tell_others' | 'remember' | 'recommend' => f !== 'recommend_to' && f in r && isAnswered(answers, f as never),
  )

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-10 px-5 py-10">
      <header className="flex items-end gap-4">
        <Cover book={s.book} className="!w-24 shrink-0" />
        <div>
          <h1 className="text-2xl font-bold">{s.book.title}</h1>
          <p className="text-sm text-neutral-500">{s.book.authors.join(', ')}</p>
        </div>
      </header>

      {shown.length > 0 && (
        <section className="flex flex-col gap-6">
          {shown.map((f) => (
            <div key={f} className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-neutral-500">{REFLECTION_LABELS[f]}</h2>
              {f === 'emotions' ? (
                <div className="flex flex-wrap gap-2">
                  {r.emotions!.map((e) => (
                    <span key={e} className="chip">{e}</span>
                  ))}
                </div>
              ) : f === 'recommend' ? (
                <p>{r.recommend ? `추천해요${r.recommend_to ? ` — ${r.recommend_to}` : ''}` : '추천하지 않아요'}</p>
              ) : (
                <p className="whitespace-pre-wrap leading-relaxed">{r[f] as string}</p>
              )}
            </div>
          ))}
        </section>
      )}

      {s.notes.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2">
          {s.notes.map((n, i) => (
            <figure
              key={n.id}
              className="flex flex-col gap-2 rounded-sm p-4 shadow-md"
              style={{ background: n.color, color: inkFor(n.color), transform: `rotate(${i % 2 ? 0.8 : -0.8}deg)` }}
            >
              <figcaption className="flex text-xs font-semibold">
                {n.tag && tagLabel(n.tag)}
                <span className="flex-1" />
                {n.page && <span className="font-normal opacity-70">p.{n.page}</span>}
              </figcaption>
              {n.quote && <blockquote className="border-l-2 border-current/40 pl-3 italic">{n.quote}</blockquote>}
              {n.thought && <p className="whitespace-pre-wrap">{n.thought}</p>}
            </figure>
          ))}
        </section>
      )}

      <footer className="text-center text-xs text-neutral-400">북코더로 기록했어요</footer>
    </main>
  )
}
