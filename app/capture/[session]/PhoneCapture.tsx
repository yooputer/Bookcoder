'use client'

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import Camera from '@/app/Camera'
import { joinCapture, photoData, say, toParts } from '@/lib/relay'

type Status = 'connecting' | 'waiting' | 'paired' | 'sending' | 'sent' | 'missed' | 'error'

const TEXT: Record<Status, string> = {
  connecting: '연결 중…',
  waiting: 'PC에서 📷 → 핸드폰으로 찍기를 열어 주세요',
  paired: 'PC와 연결됐어요. 책을 비추고 찍으세요',
  sending: 'PC로 보내는 중…',
  sent: 'PC가 받았어요 ✓ PC에서 문장을 표시하세요',
  missed: 'PC가 받지 못했어요. PC에서 핸드폰으로 찍기 화면을 열고 다시 찍어 주세요',
  error: '연결하지 못했어요. 같은 계정으로 로그인했는지 확인해 주세요',
}

// Phone side: camera only. The photo goes to the PC over a private Realtime channel and is not stored.
export default function PhoneCapture({ session }: { session: string }) {
  const chRef = useRef<RealtimeChannel | null>(null)
  const gotRef = useRef<(id: string) => void>(() => {})
  const [status, setStatus] = useState<Status>('connecting')

  useEffect(() => {
    const ctrl = new AbortController()
    joinCapture(session, {
      ping: () => {
        if (chRef.current) say(chRef.current, 'hello')
        setStatus((s) => (s === 'waiting' || s === 'missed' ? 'paired' : s))
      },
      got: (id) => gotRef.current(id),
    }, ctrl.signal)
      .then((c) => {
        chRef.current = c.ch
        setStatus('waiting')
        say(c.ch, 'hello', { ask: true }) // a PC already waiting answers with ping
      })
      .catch(() => !ctrl.signal.aborted && setStatus('error'))
    return () => {
      chRef.current = null
      ctrl.abort()
    }
  }, [session])

  async function send(photo: HTMLCanvasElement) {
    const ch = chRef.current
    if (!ch) return
    setStatus('sending')
    const id = crypto.randomUUID()
    const received = new Promise<boolean>((res) => {
      gotRef.current = (g) => g === id && res(true)
      setTimeout(() => res(false), 8000)
    })
    for (const p of toParts(id, photoData(photo))) {
      if ((await say(ch, 'part', p)) !== 'ok') return setStatus('missed')
    }
    setStatus((await received) ? 'sent' : 'missed')
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-neutral-900 text-white">
      <header className="px-4 py-3 text-center text-sm text-neutral-300">{TEXT[status]}</header>
      {status !== 'error' && <Camera onShot={send} disabled={status === 'connecting' || status === 'sending'} />}
    </div>
  )
}
