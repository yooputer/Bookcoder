'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Nav from '@/app/Nav'

export default function AccountPage() {
  const router = useRouter()
  const [msg, setMsg] = useState('')

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const password = String(new FormData(form).get('password'))
    if (password.length < 8) return setMsg('비밀번호는 8자 이상이어야 해요')
    const { error } = await createClient().auth.updateUser({ password })
    setMsg(error ? '비밀번호를 바꾸지 못했어요' : '비밀번호를 바꿨어요')
    if (!error) form.reset()
  }

  async function logout() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <>
      <Nav />
      <main className="mx-auto flex max-w-sm flex-col gap-6 px-6 py-8">
        <h1 className="text-2xl font-bold">계정</h1>
        <form onSubmit={changePassword} className="flex flex-col gap-3">
          <input name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" className="input" />
          <button className="btn-primary">비밀번호 변경</button>
          {msg && <p className="text-sm text-neutral-600">{msg}</p>}
        </form>
        <button onClick={logout} className="btn">로그아웃</button>
      </main>
    </>
  )
}
