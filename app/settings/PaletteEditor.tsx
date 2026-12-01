'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { MAX_COLORS, addColor, removeColor, setDefault, type Palette } from '@/lib/palette'

export default function PaletteEditor({ initial }: { initial: Palette }) {
  const [p, setP] = useState<Palette>(initial)
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  async function save(next: Palette) {
    if (next === p) return
    const prev = p
    setP(next)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('user_settings').update(next).eq('user_id', user!.id)
    if (error) {
      setP(prev)
      setError('저장하지 못했어요')
    } else setError('')
  }

  // native 'change' fires once when the picker closes; React onChange fires on every drag step
  useEffect(() => {
    const el = picker.current
    if (!el) return
    const onPick = () => save(addColor(p, el.value))
    el.addEventListener('change', onPick)
    return () => el.removeEventListener('change', onPick)
  })

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-3">
        {p.palette.map((c) => (
          <li key={c} className="relative">
            <button
              onClick={() => save(setDefault(p, c))}
              aria-label={`${c} 기본색으로`}
              className={`h-14 w-14 rounded-md shadow ${c === p.default_color ? 'ring-2 ring-neutral-900 ring-offset-2' : ''}`}
              style={{ background: c }}
            >
              {c === p.default_color && <span className="text-lg">✓</span>}
            </button>
            {p.palette.length > 1 && (
              <button
                onClick={() => save(removeColor(p, c))}
                aria-label={`${c} 삭제`}
                className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-neutral-800 text-xs text-white"
              >
                ×
              </button>
            )}
          </li>
        ))}
        {p.palette.length < MAX_COLORS && (
          <li>
            <label className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-neutral-300 text-2xl text-neutral-400">
              +
              <input ref={picker} type="color" className="sr-only" />
            </label>
          </li>
        )}
      </ul>
      <p className="text-xs text-neutral-500">최대 {MAX_COLORS}색. 색을 지워도 이미 쓴 포스트잇의 색은 그대로예요.</p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}
