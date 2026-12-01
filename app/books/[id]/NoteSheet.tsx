'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { isNoteEmpty, nextSlot, type Rect } from '@/lib/note'
import type { Palette } from '@/lib/palette'
import { TAG_GROUPS } from '@/lib/tags'
import type { Note } from '@/lib/types'

type Props = {
  bookId: string
  palette: Palette
  note?: Note
  publicIds: Set<string>
  existing: Rect[]
  onClose(): void
  onSaved(n: Note): void
  onDeleted(id: string): void
}

export default function NoteSheet({ bookId, palette, note, publicIds, existing, onClose, onSaved, onDeleted }: Props) {
  // an edited note keeps its own color even if it was removed from the palette
  const colors = note && !palette.palette.includes(note.color) ? [note.color, ...palette.palette] : palette.palette
  const [color, setColor] = useState(note?.color ?? palette.default_color)
  const [tag, setTag] = useState<string | null>(note?.tag ?? null)
  const [page, setPage] = useState(note?.page?.toString() ?? '')
  const [quote, setQuote] = useState(note?.quote ?? '')
  const [thought, setThought] = useState(note?.thought ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const empty = isNoteEmpty({ tag, quote, thought })
  const pageNum = parseInt(page, 10)

  async function save() {
    if (empty || busy) return
    setBusy(true)
    const fields = {
      color,
      tag,
      page: pageNum > 0 ? pageNum : null,
      quote: quote.trim() || null,
      thought: thought.trim() || null,
    }
    const supabase = createClient()
    const q = note
      ? supabase.from('notes').update(fields).eq('id', note.id)
      : supabase.from('notes').insert({ ...fields, book_id: bookId, ...nextSlot(existing) })
    const { data, error } = await q.select('*').single()
    setBusy(false)
    if (error) {
      setError(error.message.includes('NOTE_LIMIT') ? '이 책은 포스트잇 50장이 최대예요' : '저장하지 못했어요')
      return
    }
    onSaved(data as Note)
    onClose()
  }

  async function remove() {
    if (!note || !confirm('이 포스트잇을 지울까요?')) return
    const { error } = await createClient().from('notes').delete().eq('id', note.id)
    if (error) return setError('지우지 못했어요')
    onDeleted(note.id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={note ? '포스트잇 편집' : '새 포스트잇'}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-2xl"
      >
        {note && publicIds.has(note.id) && (
          <p className="rounded bg-amber-50 px-3 py-2 text-xs text-amber-800">🔗 공개 중 — 수정하면 공개 페이지에도 바로 반영돼요</p>
        )}

        <div className="flex flex-wrap gap-2">
          {colors.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              aria-label={`색 ${c}`}
              aria-pressed={c === color}
              className={`h-8 w-8 rounded-md shadow-sm ${c === color ? 'ring-2 ring-neutral-900 ring-offset-2' : ''}`}
              style={{ background: c }}
            />
          ))}
        </div>

        <div className="flex flex-col gap-2">
          {TAG_GROUPS.map((g) => (
            <div key={g.key} className="flex flex-wrap gap-2">
              {g.tags.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTag(tag === t.key ? null : t.key)}
                  aria-pressed={tag === t.key}
                  className={`chip ${tag === t.key ? 'chip-on' : ''}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ))}
        </div>

        <input
          value={page}
          onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))}
          inputMode="numeric"
          placeholder="페이지 (선택)"
          className="input w-32"
        />
        <textarea value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="책 속 문장 (선택)" rows={2} className="input" />
        <textarea value={thought} onChange={(e) => setThought(e.target.value)} placeholder="내 생각 (선택)" rows={2} className="input" />

        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          {note && (
            <button onClick={remove} className="btn text-red-600">
              삭제
            </button>
          )}
          <span className="flex-1" />
          <button onClick={onClose} className="btn">
            취소
          </button>
          <button onClick={save} disabled={empty || busy} className="btn-primary">
            저장
          </button>
        </div>
      </div>
    </div>
  )
}
