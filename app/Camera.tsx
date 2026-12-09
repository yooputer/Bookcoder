'use client'

import { useEffect, useRef, useState } from 'react'
import { grabFrame } from '@/lib/ocr'

// In-page camera: a frame grab makes no shutter sound, unlike the phone's camera app.
// Space or the round button shoots.
export default function Camera({ onShot, disabled, children }: { onShot(photo: HTMLCanvasElement): void; disabled?: boolean; children?: React.ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let stream: MediaStream | null = null
    let alive = true
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(true)
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        stream = s
        if (!alive) return s.getTracks().forEach((t) => t.stop())
        if (videoRef.current) videoRef.current.srcObject = s
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  function shoot() {
    const v = videoRef.current
    if (disabled || !v || !v.videoWidth) return
    onShot(grabFrame(v))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      e.preventDefault()
      shoot()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden">
      {error ? (
        <p className="px-6 text-center text-sm text-neutral-400">카메라 권한이 없거나 카메라가 없어요.</p>
      ) : (
        <video ref={videoRef} autoPlay playsInline muted className="max-h-[calc(100dvh-12rem)] max-w-full" />
      )}
      <div className="flex items-center gap-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {children}
        {!error && (
          <button
            onClick={shoot}
            disabled={disabled}
            aria-label="찍기 (스페이스)"
            className="h-16 w-16 rounded-full border-4 border-white bg-white/20 disabled:opacity-30"
          />
        )}
      </div>
    </div>
  )
}
