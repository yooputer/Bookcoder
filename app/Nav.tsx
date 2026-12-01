import Link from 'next/link'

export default function Nav() {
  return (
    <nav className="sticky top-0 z-40 flex h-12 items-center gap-4 border-b border-neutral-200 bg-[var(--background)]/90 px-4 text-sm backdrop-blur">
      <Link href="/library" className="font-bold">북코더</Link>
      <span className="flex-1" />
      <Link href="/library">서재</Link>
      <Link href="/settings">설정</Link>
      <Link href="/account">계정</Link>
    </nav>
  )
}
