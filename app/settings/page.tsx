import Nav from '@/app/Nav'
import { createServerClient } from '@/lib/supabase/server'
import { DEFAULT_PALETTE } from '@/lib/palette'
import PaletteEditor from './PaletteEditor'

export default async function SettingsPage() {
  const supabase = await createServerClient()
  const { data } = await supabase.from('user_settings').select('palette, default_color').maybeSingle()
  return (
    <>
      <Nav />
      <main className="mx-auto flex max-w-sm flex-col gap-4 px-6 py-8">
        <h1 className="text-2xl font-bold">포스트잇 색</h1>
        <p className="text-sm text-neutral-500">색을 누르면 기본색이 돼요. 새 포스트잇은 기본색으로 시작해요.</p>
        <PaletteEditor initial={data ?? DEFAULT_PALETTE} />
      </main>
    </>
  )
}
