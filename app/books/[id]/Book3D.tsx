'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { FLAG_COLORS, bookTotal, flagDepth, groupCounts, tagGroup, type FlagGroup } from '@/lib/flag'
import { TAG_GROUPS, tagLabel } from '@/lib/tags'
import type { Book, Flag } from '@/lib/types'

type Props = {
  book: Book
  pageCount: number | null
  flags: Flag[]
  onOpen(f: Flag): void
  onPageCount(n: number): void
}

const W = 150
const H = 220
const FLAG_OUT = 26

const GROUP_LABEL: Record<FlagGroup, string> = {
  ...(Object.fromEntries(TAG_GROUPS.map((g) => [g.key, g.label])) as Record<Exclude<FlagGroup, 'none'>, string>),
  none: '태그 없음',
}

export default function Book3D({ book, pageCount, flags, onOpen, onPageCount }: Props) {
  const [editing, setEditing] = useState(false)
  const [input, setInput] = useState(pageCount?.toString() ?? '')
  const [error, setError] = useState('')
  const total = bookTotal(pageCount, flags.map((f) => f.page))
  // ponytail: thickness only loosely tracks page count; it just has to look like a book
  const T = Math.min(90, Math.max(30, total * 0.25))
  const counts = groupCounts(flags)
  const sorted = [...flags].sort((a, b) => a.page - b.page || a.y - b.y)

  async function savePageCount() {
    const n = parseInt(input, 10)
    if (!(n > 0)) return
    const { error } = await createClient().from('books').update({ page_count: n }).eq('id', book.id)
    if (error) return setError('저장하지 못했어요')
    setError('')
    setEditing(false)
    onPageCount(n)
  }

  const face = 'absolute inset-0 border border-neutral-300'

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pb-28 pt-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <strong>플래그 {flags.length}개</strong>
        {(Object.keys(counts) as FlagGroup[]).map(
          (g) =>
            counts[g] > 0 && (
              <span key={g} className="flex items-center gap-1 text-neutral-600">
                <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: FLAG_COLORS[g] }} />
                {GROUP_LABEL[g]} {counts[g]}
              </span>
            ),
        )}
      </div>

      {pageCount === null || editing ? (
        <form
          className="flex items-center gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault()
            savePageCount()
          }}
        >
          <span>{pageCount === null ? '전체 쪽수를 알려 주세요' : '전체 쪽수'}</span>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            placeholder="예: 320"
            className="input w-24"
          />
          <button className="btn" disabled={!(parseInt(input, 10) > 0)}>저장</button>
          {error && <span className="text-xs text-red-600">{error}</span>}
        </form>
      ) : (
        <button onClick={() => setEditing(true)} className="self-start text-xs text-neutral-500 underline">
          전체 {pageCount}쪽
        </button>
      )}

      <div className="flex justify-center py-6" style={{ perspective: 900 }}>
        <div
          className="relative"
          style={{ width: W, height: H, transformStyle: 'preserve-3d', transform: `rotateX(-12deg) rotateY(-32deg) translateZ(${T / 2}px)` }}
        >
          <div
            className={`${face} flex items-end overflow-hidden rounded-r bg-neutral-200 bg-cover bg-center p-2 text-xs font-bold text-neutral-700`}
            style={{ backgroundImage: book.thumbnail_url ? `url(${book.thumbnail_url})` : undefined }}
          >
            {!book.thumbnail_url && book.title}
          </div>
          <div className={`${face} bg-neutral-300`} style={{ transform: `translateZ(${-T}px)` }} />
          <div
            className="absolute top-0 border border-neutral-300 bg-[repeating-linear-gradient(90deg,#fff_0_2px,#eee_2px_3px)]"
            style={{ left: W, width: T, height: H, transformOrigin: 'left', transform: 'rotateY(90deg)' }}
          />
          <div
            className="absolute left-0 top-0 border border-neutral-300 bg-white"
            style={{ width: W, height: T, transformOrigin: 'top', transform: 'rotateX(-90deg)' }}
          />
          {flags.map((f) => (
            <button
              key={f.id}
              aria-label={`p.${f.page} 플래그`}
              onClick={() => onOpen(f)}
              className="absolute flex items-center"
              style={{
                left: W - 2,
                top: `calc(${f.y}% - 12px)`,
                width: FLAG_OUT + 8,
                height: 24,
                transform: `translateZ(${(-flagDepth(f.page, total) / 100) * T}px)`,
              }}
            >
              <span
                className="block h-2.5 rounded-r-sm shadow-sm"
                style={{ width: FLAG_OUT, background: FLAG_COLORS[tagGroup(f.tag)] }}
              />
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="text-center text-sm text-neutral-500">📷로 표시한 곳을 찍어 보세요</p>
      ) : (
        <ul className="flex flex-col divide-y divide-neutral-100">
          {sorted.map((f) => (
            <li key={f.id}>
              <button onClick={() => onOpen(f)} className="flex w-full gap-2 py-2 text-left text-sm">
                <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: FLAG_COLORS[tagGroup(f.tag)] }} />
                <span className="shrink-0 tabular-nums text-neutral-500">p.{f.page}</span>
                {f.tag && <span className="shrink-0 text-neutral-500">{tagLabel(f.tag)}</span>}
                <span className="whitespace-pre-wrap">{f.text || <em className="text-neutral-400">표시만</em>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
