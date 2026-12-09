'use client'

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import Camera from '@/app/Camera'
import { createClient } from '@/lib/supabase/client'
import { loadPhoto, readPage } from '@/lib/ocr'
import { captureSession, collector, dataPhoto, joinCapture, say } from '@/lib/relay'
import { TAG_GROUPS, tagLabel } from '@/lib/tags'
import type { Flag } from '@/lib/types'
import { markAtWord, rangeBoxes, rangeText, rangeY, wordAt, type OcrWord } from '@/lib/words'

type Props = {
  bookId: string
  lastPage: number | null
  onClose(): void
  onSaved(flags: Flag[]): void
}

// A flag = a run of words, a..b in reading order.
type Mark = { a: number; b: number; tag: string | null; text: string }
type Step = 'source' | 'camera' | 'phone' | 'loading' | 'reading' | 'select' | 'review'

export default function FlagCapture({ bookId, lastPage, onClose, onSaved }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLCanvasElement>(null)
  const startRef = useRef(-1)
  const [step, setStep] = useState<Step>('source')
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null)
  const [desktop] = useState(() => matchMedia('(pointer: fine)').matches)
  const [qr, setQr] = useState('')
  const [phoneUrl, setPhoneUrl] = useState('')
  const [paired, setPaired] = useState(false)
  const [words, setWords] = useState<OcrWord[]>([])
  const [marks, setMarks] = useState<Mark[]>([])
  const [active, setActive] = useState(-1)
  const [draft, setDraft] = useState<{ a: number; b: number } | null>(null)
  const [progress, setProgress] = useState(0)
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function shoot(p: HTMLCanvasElement) {
    setStep('loading')
    setPhoto(p)
  }

  // Phone mode: show a QR to the phone page and wait for a photo on the private channel.
  useEffect(() => {
    if (step !== 'phone') return
    const session = captureSession()
    const url = `${location.origin}/capture/${session}`
    setPhoneUrl(url)
    QRCode.toDataURL(url, { margin: 1, width: 240 }).then(setQr)
    const add = collector()
    let ch: RealtimeChannel | null = null
    const ctrl = new AbortController()
    let done = false
    joinCapture(session, {
      hello: (h) => {
        setPaired(true)
        if (h.ask && ch) say(ch, 'ping')
      },
      part: (p) => {
        const data = add(p)
        if (!data || done) return
        done = true
        if (ch) say(ch, 'got', { id: p.id })
        setStep('loading')
        dataPhoto(data)
          .then(loadPhoto)
          .then(setPhoto)
          .catch(() => setError('사진을 열지 못했어요'))
      },
    }, ctrl.signal)
      .then((c) => {
        ch = c.ch
        say(c.ch, 'ping') // a phone page already open answers with hello
      })
      .catch(() => !ctrl.signal.aborted && setError('폰 연결을 열지 못했어요'))
    return () => {
      setTimeout(() => ctrl.abort(), 1000) // let the 'got' reply leave first
    }
  }, [step])

  function pickFile(f: File | undefined) {
    if (!f) return
    setStep('loading')
    loadPhoto(f)
      .then(setPhoto)
      .catch(() => setError('사진을 열지 못했어요'))
  }

  useEffect(() => {
    if (!photo) return
    const ctrl = new AbortController()
    ;(async () => {
      try {
        const view = viewRef.current
        if (!view) return
        view.width = photo.width
        view.height = photo.height
        view.getContext('2d')!.drawImage(photo, 0, 0)
        setStep('reading')
        const r = await readPage(photo, setProgress, ctrl.signal)
        if (ctrl.signal.aborted) return
        setWords(r.words)
        setPage(r.page?.toString() ?? '')
        if (!r.words.length) setError('글자를 찾지 못했어요. 더 밝고 반듯하게 찍어 보세요')
        setStep('select')
      } catch {
        if (!ctrl.signal.aborted) setError('사진을 읽지 못했어요')
      }
    })()
    return () => ctrl.abort()
  }, [photo])

  function wordUnder(e: React.PointerEvent) {
    const r = boxRef.current!.getBoundingClientRect()
    return wordAt(words, ((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  }

  function down(e: React.PointerEvent) {
    if (step !== 'select' || !e.isPrimary) return
    startRef.current = wordUnder(e)
    if (startRef.current >= 0) e.currentTarget.setPointerCapture(e.pointerId)
  }

  function move(e: React.PointerEvent) {
    const a = startRef.current
    if (a < 0) return
    const b = wordUnder(e)
    if (b >= 0 && (draft || b !== a)) setDraft({ a, b })
  }

  // A drag over words makes a flag; a tap on a highlighted word selects its flag.
  function up() {
    const a = startRef.current
    startRef.current = -1
    const d = draft
    setDraft(null)
    if (a < 0) return setActive(-1)
    if (!d) return setActive(markAtWord(marks, a))
    setMarks((m) => [...m, { a: d.a, b: d.b, tag: null, text: rangeText(words, d.a, d.b) }])
    setActive(marks.length)
  }

  function cancelDrag() {
    startRef.current = -1
    setDraft(null)
  }

  function remove(i: number) {
    setMarks((m) => m.filter((_, j) => j !== i))
    setActive(-1)
  }

  function setTag(tag: string) {
    setMarks((m) => m.map((x, j) => (j === active ? { ...x, tag: x.tag === tag ? null : tag } : x)))
  }

  const pageNum = parseInt(page, 10)

  async function save() {
    if (!(pageNum > 0) || busy) return
    setBusy(true)
    const rows = marks.map((m) => ({ book_id: bookId, page: pageNum, y: rangeY(words, m.a, m.b), text: m.text.trim(), tag: m.tag }))
    const { data, error } = await createClient().from('flags').insert(rows).select('*')
    setBusy(false)
    if (error) return setError('저장하지 못했어요')
    onSaved(data as Flag[])
    onClose()
  }

  const pct = (v: number) => `${v}%`
  const activeBox = active >= 0 && marks[active] ? rangeBoxes(words, marks[active].a, marks[active].b)[0] : null

  return (
    <div role="dialog" aria-label="플래그 붙이기" className="fixed inset-0 z-50 flex flex-col bg-neutral-900 text-white">
      <header className="flex items-center gap-2 px-4 py-3 text-sm">
        <button onClick={onClose} className="px-2 py-1">취소</button>
        <span className="flex-1 text-center text-neutral-300">
          {step === 'source' && '사진을 어떻게 가져올까요?'}
          {step === 'camera' && '책을 비추고 찍으세요'}
          {step === 'phone' && (paired ? '폰과 연결됐어요. 폰에서 찍으세요' : '폰 카메라로 QR을 찍어 주세요')}
          {step === 'loading' && '사진 여는 중…'}
          {step === 'reading' && `글자 읽는 중… ${progress}%`}
          {step === 'select' && (marks.length ? `플래그 ${marks.length}개 · 탭해서 선택` : '표시할 문장을 드래그하세요')}
          {step === 'review' && '확인하고 저장하세요'}
        </span>
        {step === 'select' && (
          <button onClick={() => setStep('review')} disabled={!marks.length} className="rounded bg-white px-3 py-1 font-medium text-neutral-900 disabled:opacity-30">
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

      {step === 'source' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8">
          <button onClick={() => setStep('camera')} className="w-full max-w-xs rounded-lg bg-white py-3 font-medium text-neutral-900">
            사진 찍기
          </button>
          <label className="w-full max-w-xs cursor-pointer rounded-lg bg-white/10 py-3 text-center font-medium">
            사진 고르기
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
          </label>
          {desktop && (
            <button onClick={() => setStep('phone')} className="w-full max-w-xs rounded-lg bg-white/10 py-3 font-medium">
              핸드폰으로 찍기
            </button>
          )}
        </div>
      )}

      {step === 'camera' && <Camera onShot={shoot} />}

      {step === 'phone' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL */}
          {qr && <img src={qr} alt="폰으로 열 QR 코드" width={240} height={240} className="rounded-lg bg-white" />}
          <p className="text-sm text-neutral-400">
            폰에서도 같은 계정으로 로그인돼 있어야 해요.
            <br />
            한 번 연 폰 화면은 다음에도 그대로 쓸 수 있어요.
          </p>
          <p className="break-all text-xs text-neutral-500">{phoneUrl}</p>
        </div>
      )}

      <div className={`flex flex-1 items-center justify-center overflow-hidden ${step === 'review' || step === 'camera' || step === 'source' || step === 'phone' ? 'hidden' : ''}`}>
        <div
          ref={boxRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancelDrag}
          className="relative select-none"
          style={{ touchAction: 'pinch-zoom' }}
        >
          <canvas
            ref={viewRef}
            className={`block max-h-[calc(100dvh-10rem)] max-w-full ${step === 'reading' ? 'opacity-60' : ''} ${photo ? '' : 'hidden'}`}
          />
          {step === 'select' &&
            words.map((w, i) => (
              <div
                key={`w${i}`}
                className="pointer-events-none absolute rounded-sm border border-emerald-500/50 bg-emerald-400/10"
                style={{ left: pct(w.x), top: pct(w.y), width: pct(w.w), height: pct(w.h) }}
              />
            ))}
          {marks.flatMap((m, i) =>
            rangeBoxes(words, m.a, m.b).map((r, k) => (
              <div
                key={`${i}-${k}`}
                className={`pointer-events-none absolute rounded-sm ${i === active ? 'bg-yellow-300/50' : 'bg-sky-300/40'}`}
                style={{ left: pct(r.x), top: pct(r.y), width: pct(r.w), height: pct(r.h) }}
              >
                {k === 0 && m.tag && (
                  <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-black/70 px-1 text-xs text-white">{tagLabel(m.tag)}</span>
                )}
              </div>
            )),
          )}
          {draft &&
            rangeBoxes(words, draft.a, draft.b).map((r, k) => (
              <div
                key={k}
                className="pointer-events-none absolute rounded-sm bg-yellow-200/50"
                style={{ left: pct(r.x), top: pct(r.y), width: pct(r.w), height: pct(r.h) }}
              />
            ))}
          {activeBox && step === 'select' && (
            <button
              aria-label={`플래그 ${active + 1} 삭제`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => remove(active)}
              className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full bg-black text-sm text-white"
              style={{ left: pct(activeBox.x), top: pct(activeBox.y) }}
            >
              ✕
            </button>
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
                  rows={3}
                  className="input"
                />
              </li>
            ))}
          </ol>
          <button onClick={() => setStep('select')} className="btn mt-4">← 더 표시하기</button>
        </div>
      )}

      {step === 'select' && active >= 0 && marks[active] && (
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
