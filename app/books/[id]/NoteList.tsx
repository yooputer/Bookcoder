'use client'

import { useMemo, useState } from 'react'
import { ALL_TAGS, tagLabel } from '@/lib/tags'
import { inkFor } from '@/lib/palette'
import type { Note } from '@/lib/types'

type Props = { notes: Note[]; publicIds: Set<string>; onOpen(n: Note): void; className?: string }

export default function NoteList({ notes, publicIds, onOpen, className = '' }: Props) {
  const [tag, setTag] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [byPage, setByPage] = useState(false)

  const usedTags = ALL_TAGS.filter((t) => notes.some((n) => n.tag === t.key))
  const usedColors = [...new Set(notes.map((n) => n.color))]

  const shown = useMemo(() => {
    const list = notes.filter((n) => (!tag || n.tag === tag) && (!color || n.color === color))
    return byPage
      ? [...list].sort((a, b) => (a.page ?? Infinity) - (b.page ?? Infinity))
      : [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))
  }, [notes, tag, color, byPage])

  if (notes.length === 0) {
    return (
      <p className={`px-4 py-10 text-center text-neutral-500 ${className}`}>
        읽다가 마음에 걸리는 곳이 있으면
        <br />+ 를 눌러 포스트잇을 붙여 보세요.
      </p>
    )
  }

  return (
    <section className={`flex flex-col gap-3 px-4 pb-28 ${className}`}>
      <div className="flex gap-2 overflow-x-auto py-1">
        <button onClick={() => setByPage(!byPage)} className="chip">
          {byPage ? '페이지순' : '최신순'}
        </button>
        {usedColors.map((c) => (
          <button
            key={c}
            onClick={() => setColor(color === c ? null : c)}
            aria-label={`색 ${c} 필터`}
            aria-pressed={color === c}
            className={`h-8 w-8 shrink-0 rounded-full ${color === c ? 'ring-2 ring-neutral-900 ring-offset-1' : ''}`}
            style={{ background: c }}
          />
        ))}
        {usedTags.map((t) => (
          <button key={t.key} onClick={() => setTag(tag === t.key ? null : t.key)} className={`chip ${tag === t.key ? 'chip-on' : ''}`}>
            {t.label}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-3">
        {shown.map((n) => (
          <li key={n.id}>
            <button
              onClick={() => onOpen(n)}
              className="flex min-h-28 w-full flex-col gap-1 rounded-sm p-3 text-left text-sm shadow-md"
              style={{ background: n.color, color: inkFor(n.color) }}
            >
              <span className="flex items-center gap-1 text-xs font-semibold">
                {n.tag && <span>{tagLabel(n.tag)}</span>}
                <span className="flex-1" />
                {n.page && <span className="font-normal opacity-70">p.{n.page}</span>}
                {publicIds.has(n.id) && <span title="공개 중">🔗</span>}
              </span>
              {n.quote && <span className="whitespace-pre-wrap break-words italic">{n.quote}</span>}
              {n.thought && <span className="whitespace-pre-wrap break-words">{n.thought}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
