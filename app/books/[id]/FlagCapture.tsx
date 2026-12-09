'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { isTinyRegion, markAt, normalizeRegion, regionY, type Region } from '@/lib/flag'
import { loadPhoto, recognize } from '@/lib/ocr'
import { TAG_GROUPS, tagLabel } from '@/lib/tags'
import type { Flag } from '@/lib/types'

type Props = {
  bookId: string
  file: File
  lastPage: number | null
  onClose(): void
  onSaved(flags: Flag[]): void
}

type Mark = Region & { tag: string | null; text: string }
type Step = 'loading' | 'drag' | 'reading' | 'review'

export default function FlagCapture({ bookId, file, lastPage, onClose, onSaved }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLCanvasElement>(null)
  const photoRef = useRef<HTMLCanvasElement | null>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)
  const [step, setStep] = useState<Step>('loading')
  const [marks, setMarks] = useState<Mark[]>([])
  const [active, setActive] = useState(-1)
  const [draft, setDraft] = useState<Region | null>(null)
  const [progress, setProgress] = useState([0, 0])
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    loadPhoto(file)
      .then((photo) => {
        const view = viewRef.current
        if (!alive || !view) return
        photoRef.current = photo
        view.width = photo.width
        view.height = photo.height
        view.getContext('2d')!.drawImage(photo, 0, 0)
        setStep('drag')
      })
      .catch(() => alive && setError('사진을 열지 못했어요'))
    return () => {
      alive = false
      photoRef.current = null
    }
  }, [file])

  function pct(e: React.PointerEvent) {
    const r = boxRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }
  }

  function down(e: React.PointerEvent) {
    if (step !== 'drag') return
    e.currentTarget.setPointerCapture(e.pointerId)
    startRef.current = pct(e)
  }

  function move(e: React.PointerEvent) {
    const s = startRef.current
    if (!s) return
    const p = pct(e)
    setDraft(normalizeRegion(s.x, s.y, p.x, p.y))
  }

  // A drag draws a new mark (even inside an existing one); a tap selects the mark under it.
  function up(e: React.PointerEvent) {
    const s = startRef.current
    startRef.current = null
    setDraft(null)
    if (!s) return
    const p = pct(e)
    const r = normalizeRegion(s.x, s.y, p.x, p.y)
    if (isTinyRegion(r)) return setActive(markAt(marks, p.x, p.y))
    setMarks((m) => [...m, { ...r, tag: null, text: '' }])
    setActive(marks.length)
  }

  function cancel() {
    startRef.current = null
    setDraft(null)
  }

  function remove(i: number) {
    setMarks((m) => m.filter((_, j) => j !== i))
    setActive(-1)
  }

  function setTag(tag: string) {
    setMarks((m) => m.map((x, j) => (j === active ? { ...x, tag: x.tag === tag ? null : tag } : x)))
  }

  async function read() {
    if (!photoRef.current) return
    setError('')
    setStep('reading')
    try {
      const { texts, page } = await recognize(photoRef.current, marks, (d, t) => setProgress([d, t]))
      setMarks((m) => m.map((x, i) => ({ ...x, text: texts[i] ?? '' })))
      setPage(page?.toString() ?? '')
      setStep('review')
    } catch {
      setError('글자 인식에 실패했어요')
      setStep('drag')
    }
  }

  const pageNum = parseInt(page, 10)

  async function save() {
    if (!(pageNum > 0) || busy) return
    setBusy(true)
    const rows = marks.map((m) => ({ book_id: bookId, page: pageNum, y: regionY(m), text: m.text.trim(), tag: m.tag }))
    const { data, error } = await createClient().from('flags').insert(rows).select('*')
    setBusy(false)
    if (error) return setError('저장하지 못했어요')
    onSaved(data as Flag[])
    onClose()
  }

  return (
    <div role="dialog" aria-label="플래그 붙이기" className="fixed inset-0 z-50 flex flex-col bg-neutral-900 text-white">
      <header className="flex items-center gap-2 px-4 py-3 text-sm">
        <button onClick={onClose} className="px-2 py-1">취소</button>
        <span className="flex-1 text-center text-neutral-300">
          {step === 'drag' && (marks.length ? `플래그 ${marks.length}개 · 탭해서 선택` : '표시할 곳을 드래그하세요')}
          {step === 'reading' && (progress[1] ? `글자 읽는 중… ${progress[0]}/${progress[1]}` : '글자 인식 준비 중…')}
          {step === 'review' && '확인하고 저장하세요'}
        </span>
        {step === 'drag' && (
          <button onClick={read} disabled={!marks.length} className="rounded bg-white px-3 py-1 font-medium text-neutral-900 disabled:opacity-30">
            완료
          </button>
        )}
        {step === 'review' && (
          <button onClick={save} disabled={!(pageNum > 0) || busy} className="rounded bg-white px-3 py-1 font-medium text-neutral-900 disabled:opacity-30">
            저장
          </button>
        )}
      </header>

      {error && <p className="px-4 pb-2 text-center text-sm text-red-300">{error}</p>}

      <div className={`flex flex-1 items-center justify-center overflow-hidden ${step === 'review' ? 'hidden' : ''}`}>
          <div
            ref={boxRef}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            className="relative touch-none"
          >
            <canvas ref={viewRef} className={`block max-h-[calc(100dvh-10rem)] max-w-full select-none ${step === 'loading' ? 'hidden' : ''}`} />
            {step === 'loading' && !error && <p className="p-8 text-neutral-400">사진 여는 중…</p>}
            {marks.map((m, i) => (
              <div
                key={i}
                className={`pointer-events-none absolute border-2 ${i === active ? 'border-yellow-300 bg-yellow-300/25' : 'border-sky-300 bg-sky-300/20'}`}
                style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}
              >
                {m.tag && <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-black/70 px-1 text-xs">{tagLabel(m.tag)}</span>}
                {i === active && step === 'drag' && (
                  <button
                    aria-label={`플래그 ${i + 1} 삭제`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => remove(i)}
                    className="pointer-events-auto absolute -right-3 -top-3 flex h-7 w-7 items-center justify-center rounded-full bg-black text-sm text-white"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            {draft && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-white"
                style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.w}%`, height: `${draft.h}%` }}
              />
            )}
          </div>
        </div>
      {step === 'review' && (
        <div className="flex-1 overflow-y-auto bg-white px-4 py-4 text-neutral-900">
          <label className="mb-4 flex items-center gap-2 text-sm">
            페이지
            <input
              value={page}
              onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              placeholder={lastPage ? `p.${lastPage}` : '숫자'}
              className="input w-24"
            />
            {!(pageNum > 0) && <span className="text-xs text-red-600">페이지를 적어 주세요</span>}
          </label>
          <ol className="flex flex-col gap-3">
            {marks.map((m, i) => (
              <li key={i} className="flex flex-col gap-1">
                <span className="text-xs text-neutral-500">플래그 {i + 1}{m.tag && ` · ${tagLabel(m.tag)}`}</span>
                <textarea
                  value={m.text}
                  onChange={(e) => setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                  placeholder="인식된 글자가 없어요 (비워 둬도 돼요)"
                  rows={3}
                  className="input"
                />
              </li>
            ))}
          </ol>
        </div>
      )}

      {step === 'drag' && active >= 0 && marks[active] && (
        <div className="flex gap-2 overflow-x-auto px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {TAG_GROUPS.flatMap((g) => g.tags).map((t) => (
            <button
              key={t.key}
              onClick={() => setTag(t.key)}
              aria-pressed={marks[active].tag === t.key}
              className={`shrink-0 rounded-full border px-3 py-1 text-sm ${marks[active].tag === t.key ? 'border-white bg-white text-neutral-900' : 'border-neutral-500'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
