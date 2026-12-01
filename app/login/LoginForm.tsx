'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { safeNext } from '@/lib/safe-next'

export default function LoginForm({ next }: { next?: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await createClient().auth.signInWithPassword({
      email: String(f.get('email')),
      password: String(f.get('password')),
    })
    setBusy(false)
    if (error) return setError('이메일 또는 비밀번호가 맞지 않아요')
    router.replace(safeNext(next))
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input name="email" type="email" required autoComplete="email" placeholder="이메일" className="input" />
      <input name="password" type="password" required autoComplete="current-password" placeholder="비밀번호" className="input" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="btn-primary">
        {busy ? '로그인 중…' : '로그인'}
      </button>
    </form>
  )
}
