'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { TAG_GROUPS } from '@/lib/tags'
import type { Flag } from '@/lib/types'

type Props = {
  flag: Flag
  onClose(): void
  onSaved(f: Flag): void
  onDeleted(id: string): void
}

export default function FlagSheet({ flag, onClose, onSaved, onDeleted }: Props) {
  const [page, setPage] = useState(flag.page.toString())
  const [tag, setTag] = useState(flag.tag)
  const [text, setText] = useState(flag.text)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const pageNum = parseInt(page, 10)

  async function save() {
    if (!(pageNum > 0) || busy) return
    setBusy(true)
    const { data, error } = await createClient()
      .from('flags')
      .update({ page: pageNum, tag, text: text.trim() })
      .eq('id', flag.id)
      .select('*')
      .single()
    setBusy(false)
    if (error) return setError('저장하지 못했어요')
    onSaved(data as Flag)
    onClose()
  }

  async function remove() {
    if (!confirm('이 플래그를 지울까요?')) return
    const { error } = await createClient().from('flags').delete().eq('id', flag.id)
    if (error) return setError('지우지 못했어요')
    onDeleted(flag.id)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="플래그"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-2xl"
      >
        <label className="flex items-center gap-2 text-sm">
          페이지
          <input value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className="input w-24" />
        </label>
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
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="표시한 문장" rows={4} className="input" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button onClick={remove} className="btn text-red-600">삭제</button>
          <span className="flex-1" />
          <button onClick={onClose} className="btn">취소</button>
          <button onClick={save} disabled={!(pageNum > 0) || busy} className="btn-primary">저장</button>
        </div>
      </div>
    </div>
  )
}
