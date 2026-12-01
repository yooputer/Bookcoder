import { NextResponse } from 'next/server'
import { mapKakaoDoc, type KakaoDoc } from '@/lib/kakao'
import { createServerClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const q = new URL(request.url).searchParams.get('q')?.trim()
  if (!q) return NextResponse.json({ error: 'empty_query' }, { status: 400 })

  const key = process.env.KAKAO_REST_API_KEY
  if (!key) return NextResponse.json({ error: 'search_failed' }, { status: 502 })

  try {
    const res = await fetch(`https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(q)}&size=10`, {
      headers: { Authorization: `KakaoAK ${key}` },
    })
    if (!res.ok) return NextResponse.json({ error: 'search_failed' }, { status: 502 })
    const { documents } = (await res.json()) as { documents: KakaoDoc[] }
    return NextResponse.json({ items: documents.map(mapKakaoDoc) })
  } catch {
    return NextResponse.json({ error: 'search_failed' }, { status: 502 })
  }
}
