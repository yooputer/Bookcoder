'use client'

import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { EMOTIONS } from '@/lib/emotions'
import { inkFor } from '@/lib/palette'
import { REFLECTION_LABELS, TEXT_FIELDS, type TextField } from '@/lib/reflection'
import { tagLabel } from '@/lib/tags'
import type { Note, Reflection } from '@/lib/types'

type Draft = Pick<Reflection, 'emotions' | 'impressive' | 'tell_others' | 'remember' | 'recommend' | 'recommend_to'>

export default function ReflectForm({ bookId, initial, notes }: { bookId: string; initial: Reflection | null; notes: Note[] }) {
  const [d, setD] = useState<Draft>({
    emotions: initial?.emotions ?? [],
    impressive: initial?.impressive ?? '',
    tell_others: initial?.tell_others ?? '',
    remember: initial?.remember ?? '',
    recommend: initial?.recommend ?? null,
    recommend_to: initial?.recommend_to ?? '',
  })
  const [status, setStatus] = useState<'' | 'saving' | 'saved' | 'error'>('')
  const lastField = useRef<TextField>('impressive')
  const areas = useRef<Partial<Record<TextField, HTMLTextAreaElement | null>>>({})

  async function save(next: Draft) {
    setStatus('saving')
    const clean = Object.fromEntries(
      Object.entries(next).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]),
    )
    const { error } = await createClient()
      .from('reflections')
      .upsert({ book_id: bookId, ...clean, updated_at: new Date().toISOString() })
    setStatus(error ? 'error' : 'saved')
  }

  function update(patch: Partial<Draft>, persist = false) {
    const next = { ...d, ...patch }
    setD(next)
    if (persist) save(next)
  }

  function toggleEmotion(e: string) {
    update({ emotions: d.emotions.includes(e) ? d.emotions.filter((x) => x !== e) : [...d.emotions, e] }, true)
  }

  function insertFromNote(n: Note) {
    const text = n.quote || n.thought
    if (!text) return
    const field = lastField.current
    const el = areas.current[field]
    const cur = d[field] ?? ''
    const at = el && document.activeElement === el ? el.selectionStart : cur.length
    const piece = (n.quote ? `"${text}"` : text) + (n.page ? ` (p.${n.page})` : '')
    const sep = at > 0 && !cur.slice(0, at).endsWith('\n') ? '\n' : ''
    update({ [field]: cur.slice(0, at) + sep + piece + cur.slice(at) } as Partial<Draft>, true)
  }

  const usable = notes.filter((n) => n.quote || n.thought)

  return (
    <div className="mt-6 grid gap-8 md:grid-cols-[1fr_16rem]">
      <div className="flex flex-col gap-8">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-semibold">1. {REFLECTION_LABELS.emotions}</legend>
          <div className="flex flex-wrap gap-2">
            {EMOTIONS.map((e) => (
              <button key={e} onClick={() => toggleEmotion(e)} aria-pressed={d.emotions.includes(e)} className={`chip ${d.emotions.includes(e) ? 'chip-on' : ''}`}>
                {e}
              </button>
            ))}
          </div>
        </fieldset>

        {TEXT_FIELDS.map((f, i) => (
          <label key={f} className="flex flex-col gap-2">
            <span className="font-semibold">{i + 2}. {REFLECTION_LABELS[f]}</span>
            <textarea
              ref={(el) => {
                areas.current[f] = el
              }}
              value={d[f] ?? ''}
              onFocus={() => (lastField.current = f)}
              onChange={(e) => update({ [f]: e.target.value } as Partial<Draft>)}
              onBlur={() => save(d)}
              rows={4}
              className="input"
            />
          </label>
        ))}

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-semibold">5. {REFLECTION_LABELS.recommend}</legend>
          <div className="flex gap-2">
            {[
              { v: true, label: '추천할래요' },
              { v: false, label: '아니요' },
            ].map((o) => (
              <button
                key={o.label}
                onClick={() => update({ recommend: d.recommend === o.v ? null : o.v }, true)}
                aria-pressed={d.recommend === o.v}
                className={`chip ${d.recommend === o.v ? 'chip-on' : ''}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {d.recommend && (
            <input
              value={d.recommend_to ?? ''}
              onChange={(e) => update({ recommend_to: e.target.value })}
              onBlur={() => save(d)}
              placeholder={REFLECTION_LABELS.recommend_to}
              className="input"
            />
          )}
        </fieldset>

        <p className="h-5 text-sm text-neutral-500" aria-live="polite">
          {status === 'saving' ? '저장 중…' : status === 'saved' ? '저장됨' : status === 'error' ? '저장하지 못했어요. 다시 시도해 주세요.' : ''}
        </p>
      </div>

      {usable.length > 0 && (
        <aside className="md:sticky md:top-16 md:max-h-[calc(100dvh-5rem)] md:self-start md:overflow-y-auto">
          <details className="group md:[&>summary]:pointer-events-none" open>
            <summary className="mb-2 cursor-pointer text-sm font-semibold">내 포스트잇에서 가져오기</summary>
            <p className="mb-2 text-xs text-neutral-500">누르면 마지막으로 쓰던 칸(2~4번)에 붙여 넣어요.</p>
            <ul className="flex flex-col gap-2">
              {usable.map((n) => (
                <li key={n.id}>
                  <button
                    onMouseDown={(e) => e.preventDefault()} // keep textarea focus + caret
                    onClick={() => insertFromNote(n)}
                    className="w-full rounded-sm p-2 text-left text-xs shadow"
                    style={{ background: n.color, color: inkFor(n.color) }}
                  >
                    <span className="flex gap-1 font-semibold">
                      {n.tag && tagLabel(n.tag)}
                      <span className="flex-1" />
                      {n.page && <span className="font-normal opacity-70">p.{n.page}</span>}
                    </span>
                    {n.quote ? (
                      <span className="block whitespace-pre-wrap break-words italic">{n.quote}</span>
                    ) : (
                      <span className="block whitespace-pre-wrap break-words">{n.thought}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </aside>
      )}
    </div>
  )
}
