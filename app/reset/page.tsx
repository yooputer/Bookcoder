'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// Two modes: request a reset email, or (arriving from the email link with a recovery session) set a new password.
export default function ResetPage() {
  const router = useRouter()
  const [recovering, setRecovering] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const supabase = createClient()
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function requestEmail(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email'))
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/reset`,
    })
    setMsg(error ? '메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.' : '메일을 보냈어요. 메일의 링크를 눌러 주세요.')
  }

  async function setPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const password = String(new FormData(e.currentTarget).get('password'))
    if (password.length < 8) return setMsg('비밀번호는 8자 이상이어야 해요')
    const { error } = await createClient().auth.updateUser({ password })
    if (error) return setMsg('비밀번호를 바꾸지 못했어요. 링크가 만료됐다면 다시 요청해 주세요.')
    router.replace('/')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-bold">비밀번호 재설정</h1>
      {recovering ? (
        <form onSubmit={setPassword} className="flex flex-col gap-3">
          <input name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" className="input" />
          <button className="btn-primary">비밀번호 바꾸기</button>
        </form>
      ) : (
        <form onSubmit={requestEmail} className="flex flex-col gap-3">
          <input name="email" type="email" required autoComplete="email" placeholder="가입한 이메일" className="input" />
          <button className="btn-primary">재설정 메일 받기</button>
        </form>
      )}
      {msg && <p className="text-sm text-neutral-600">{msg}</p>}
    </main>
  )
}
