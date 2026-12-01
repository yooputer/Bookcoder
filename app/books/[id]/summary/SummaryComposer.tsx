'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { inkFor } from '@/lib/palette'
import { REFLECTION_LABELS, TEXT_FIELDS, isAnswered, type ReflectionField } from '@/lib/reflection'
import { tagLabel } from '@/lib/tags'
import type { Note, Reflection, SummaryPage } from '@/lib/types'

type Props = { initial: SummaryPage; notes: Note[]; reflection: Reflection | null }

// recommend + recommend_to are picked together
const GROUPS: { key: string; fields: ReflectionField[] }[] = [
  { key: 'emotions', fields: ['emotions'] },
  ...TEXT_FIELDS.map((f) => ({ key: f, fields: [f] as ReflectionField[] })),
  { key: 'recommend', fields: ['recommend', 'recommend_to'] },
]

export default function SummaryComposer({ initial, notes, reflection }: Props) {
  const [page, setPage] = useState(initial)
  const [error, setError] = useState('')
  const [origin, setOrigin] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => setOrigin(location.origin), [])

  async function save(patch: Partial<SummaryPage>) {
    const prev = page
    setPage({ ...page, ...patch })
    const { error } = await createClient().from('summary_pages').update(patch).eq('book_id', page.book_id)
    if (error) {
      setPage(prev)
      setError('저장하지 못했어요')
    } else setError('')
  }

  // drop ids of notes that no longer exist
  const ids = page.note_ids.filter((id) => notes.some((n) => n.id === id))
  const byId = new Map(notes.map((n) => [n.id, n]))

  function toggleNote(id: string) {
    save({ note_ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] })
  }

  function move(id: string, dir: -1 | 1) {
    const i = ids.indexOf(id)
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    const next = [...ids]
    ;[next[i], next[j]] = [next[j], next[i]]
    save({ note_ids: next })
  }

  // show answered groups, plus any still-picked group so it can be unticked after its answer was cleared
  const answered = GROUPS.filter(
    ({ key, fields }) =>
      (reflection && isAnswered(reflection, key as Parameters<typeof isAnswered>[1])) ||
      fields.some((f) => page.reflection_fields.includes(f)),
  )

  function toggleGroup(fields: ReflectionField[]) {
    const on = fields.every((f) => page.reflection_fields.includes(f))
    save({
      reflection_fields: on
        ? page.reflection_fields.filter((f) => !fields.includes(f as ReflectionField))
        : [...new Set([...page.reflection_fields, ...fields])],
    })
  }

  const url = `${origin}/s/${page.slug}`

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-4">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={page.is_public}
            onChange={(e) => save({ is_public: e.target.checked })}
            className="h-5 w-5"
          />
          <span className="font-semibold">공개하기</span>
          <span className="text-sm text-neutral-500">{page.is_public ? '링크가 있는 누구나 볼 수 있어요' : '나만 볼 수 있어요'}</span>
        </label>
        {page.is_public && (
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-neutral-100 px-2 py-1.5 text-sm">{url}</code>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(url)
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
              className="btn"
            >
              {copied ? '복사됨' : '복사'}
            </button>
            <a href={`/s/${page.slug}`} target="_blank" className="btn">미리보기</a>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">마무리 답변</h2>
        {answered.length === 0 ? (
          <p className="text-sm text-neutral-500">아직 답한 질문이 없어요.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {answered.map(({ key, fields }) => (
              <li key={key}>
                <label className="flex items-start gap-3 rounded-lg bg-white p-3 shadow-sm">
                  <input
                    type="checkbox"
                    checked={fields.every((f) => page.reflection_fields.includes(f))}
                    onChange={() => toggleGroup(fields)}
                    className="mt-1 h-5 w-5"
                  />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium">{REFLECTION_LABELS[fields[0]]}</span>
                    <span className="line-clamp-2 text-sm text-neutral-600">{reflection ? answerText(reflection, key) || '(비어 있음)' : '(비어 있음)'}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">포스트잇 <span className="text-sm font-normal text-neutral-500">{ids.length}장 선택</span></h2>
        {ids.length > 0 && (
          <ol className="mb-4 flex flex-col gap-2">
            {ids.map((id, i) => {
              const n = byId.get(id)!
              return (
                <li key={id} className="flex items-center gap-2">
                  <span className="w-5 text-right text-xs text-neutral-400">{i + 1}</span>
                  <NoteChip n={n} />
                  <button onClick={() => move(id, -1)} disabled={i === 0} aria-label="위로" className="btn !px-2 !py-1">↑</button>
                  <button onClick={() => move(id, 1)} disabled={i === ids.length - 1} aria-label="아래로" className="btn !px-2 !py-1">↓</button>
                </li>
              )
            })}
          </ol>
        )}
        {notes.length === 0 ? (
          <p className="text-sm text-neutral-500">아직 포스트잇이 없어요.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {notes.map((n) => (
              <li key={n.id}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={ids.includes(n.id)} onChange={() => toggleNote(n.id)} className="mt-2 h-5 w-5" />
                  <NoteChip n={n} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function NoteChip({ n }: { n: Note }) {
  return (
    <span className="min-w-0 flex-1 rounded-sm p-2 text-xs shadow" style={{ background: n.color, color: inkFor(n.color) }}>
      <span className="flex gap-1 font-semibold">
        {n.tag && tagLabel(n.tag)}
        <span className="flex-1" />
        {n.page && <span className="font-normal opacity-70">p.{n.page}</span>}
      </span>
      {n.quote && <span className="block whitespace-pre-wrap break-words italic">{n.quote}</span>}
      {n.thought && <span className="block whitespace-pre-wrap break-words">{n.thought}</span>}
    </span>
  )
}

function answerText(r: Reflection, key: string): string {
  if (key === 'emotions') return r.emotions.join(', ')
  if (key === 'recommend') return r.recommend ? `추천해요${r.recommend_to ? ` — ${r.recommend_to}` : ''}` : '추천하지 않아요'
  return String(r[key as keyof Reflection] ?? '')
}
