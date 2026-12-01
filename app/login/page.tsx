import Link from 'next/link'
import LoginForm from './LoginForm'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-bold">북코더</h1>
      <LoginForm next={next} />
      <Link href="/reset" className="text-sm text-neutral-500 underline">
        비밀번호를 잊었어요
      </Link>
    </main>
  )
}
