import { afterEach, expect, test, vi } from 'vitest'
import { mapKakaoDoc } from '@/lib/kakao'

vi.mock('@/lib/supabase/server', () => ({
  createServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('mapKakaoDoc picks 13-digit isbn and maps fields', () => {
  expect(
    mapKakaoDoc({ title: '데미안', authors: ['헤르만 헤세'], publisher: '민음사', isbn: '8937460440 9788937460449', thumbnail: 'https://x/y.jpg' }),
  ).toEqual({ title: '데미안', authors: ['헤르만 헤세'], publisher: '민음사', isbn: '9788937460449', thumbnail_url: 'https://x/y.jpg' })
})

test('mapKakaoDoc empty thumbnail/isbn become null', () => {
  expect(mapKakaoDoc({ title: 't', authors: [], publisher: '', isbn: '', thumbnail: '' })).toEqual({
    title: 't', authors: [], publisher: null, isbn: null, thumbnail_url: null,
  })
})

const req = (q: string) => new Request(`http://localhost/api/books/search?q=${encodeURIComponent(q)}`)

test('search route returns 400 for empty query', async () => {
  const { GET } = await import('@/app/api/books/search/route')
  expect((await GET(req('  '))).status).toBe(400)
})

test('search route returns 502 when KAKAO_REST_API_KEY missing', async () => {
  vi.stubEnv('KAKAO_REST_API_KEY', '')
  const { GET } = await import('@/app/api/books/search/route')
  const res = await GET(req('데미안'))
  expect(res.status).toBe(502)
  expect(await res.json()).toEqual({ error: 'search_failed' })
})

test('search route returns 502 when kakao responds non-200', async () => {
  vi.stubEnv('KAKAO_REST_API_KEY', 'k')
  vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 401 })))
  const { GET } = await import('@/app/api/books/search/route')
  expect((await GET(req('데미안'))).status).toBe(502)
})

test('search route maps kakao documents', async () => {
  vi.stubEnv('KAKAO_REST_API_KEY', 'k')
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
    Response.json({ documents: [{ title: '데미안', authors: ['헤세'], publisher: 'p', isbn: '9788937460449', thumbnail: '' }] }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const { GET } = await import('@/app/api/books/search/route')
  const res = await GET(req('데미안'))
  expect(res.status).toBe(200)
  expect((await res.json()).items[0].title).toBe('데미안')
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: { Authorization: 'KakaoAK k' } })
})
