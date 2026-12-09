import { describe, expect, test } from 'vitest'
import { addBook, addNote, anon, createUser } from './helpers'

describe('schema, RLS, public summary', () => {
  test('new user gets default palette', async () => {
    const a = await createUser()
    const { data, error } = await a.from('user_settings').select().single()
    expect(error).toBeNull()
    expect(data.palette).toEqual(['#F7A8B8', '#A8D8EA', '#FCE38A'])
    expect(data.default_color).toBe('#F7A8B8')
  })

  test('user cannot read another user notes', async () => {
    const a = await createUser()
    const b = await createUser()
    const book = await addBook(a)
    const { error } = await addNote(a, book)
    expect(error).toBeNull()
    const { data } = await b.from('notes').select()
    expect(data).toEqual([])
  })

  test('user cannot add note to another user book', async () => {
    const a = await createUser()
    const b = await createUser()
    const book = await addBook(a)
    const { error } = await addNote(b, book)
    expect(error).not.toBeNull()
  })

  test('empty note rejected', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { error } = await addNote(a, book, { quote: '  ', thought: null })
    expect(error).not.toBeNull()
  })

  test('note without quote or thought rejected', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { error } = await addNote(a, book, { quote: null, thought: ' ' })
    expect(error).not.toBeNull()
  })

  test('notes.tag column is gone', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { error } = await addNote(a, book, { quote: 'q', tag: 'why' })
    expect(error).not.toBeNull()
  })

  test('51st note rejected', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const rows = Array.from({ length: 50 }, () => ({
      book_id: book, color: '#F7A8B8', quote: 'q', x: 0, y: 0, w: 9, h: 18,
    }))
    const { error: e50 } = await a.from('notes').insert(rows)
    expect(e50).toBeNull()
    const { error } = await addNote(a, book)
    expect(error?.message).toContain('NOTE_LIMIT')
  })

  test('public summary null when private or unknown slug', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { data: page } = await a.from('summary_pages').insert({ book_id: book }).select('slug').single()
    const r1 = await anon().rpc('get_public_summary', { p_slug: page!.slug })
    expect(r1.error).toBeNull()
    expect(r1.data).toBeNull()
    const r2 = await anon().rpc('get_public_summary', { p_slug: 'nope' })
    expect(r2.data).toBeNull()
  })

  test('public summary returns chosen notes in order and chosen reflection fields only', async () => {
    const a = await createUser()
    const book = await addBook(a, '데미안')
    const { data: n1 } = await addNote(a, book, { quote: '첫째' })
    const { data: n2 } = await addNote(a, book, { quote: '둘째' })
    await addNote(a, book, { quote: '안 고름' })
    await a.from('reflections').insert({ book_id: book, remember: '기억', impressive: '비공개' })
    const { data: page } = await a
      .from('summary_pages')
      .insert({ book_id: book, is_public: true, note_ids: [n2!.id, n1!.id], reflection_fields: ['remember'] })
      .select('slug')
      .single()
    const { data, error } = await anon().rpc('get_public_summary', { p_slug: page!.slug })
    expect(error).toBeNull()
    expect(data.book.title).toBe('데미안')
    expect(data.notes.map((n: { id: string }) => n.id)).toEqual([n2!.id, n1!.id])
    expect(data.notes[0]).not.toHaveProperty('user_id')
    expect(data.reflection).toEqual({ remember: '기억' })
  })

  test('public summary ignores foreign note ids', async () => {
    const a = await createUser()
    const b = await createUser()
    const bookA = await addBook(a)
    const bookB = await addBook(b)
    const { data: secret } = await addNote(b, bookB, { thought: '비밀' })
    const { data: page, error } = await a
      .from('summary_pages')
      .insert({ book_id: bookA, is_public: true, note_ids: [secret!.id] })
      .select('slug')
      .single()
    expect(error).toBeNull()
    const { data } = await anon().rpc('get_public_summary', { p_slug: page!.slug })
    expect(data.notes).toEqual([])
  })

  test('public summary skips deleted notes', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { data: n1 } = await addNote(a, book, { quote: '남음' })
    const { data: n2 } = await addNote(a, book, { quote: '삭제됨' })
    const { data: page } = await a
      .from('summary_pages')
      .insert({ book_id: book, is_public: true, note_ids: [n1!.id, n2!.id] })
      .select('slug')
      .single()
    await a.from('notes').delete().eq('id', n2!.id)
    const { data, error } = await anon().rpc('get_public_summary', { p_slug: page!.slug })
    expect(error).toBeNull()
    expect(data.notes.map((n: { id: string }) => n.id)).toEqual([n1!.id])
  })

  test('reflection_fields rejects unknown keys', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { error } = await a.from('summary_pages').insert({ book_id: book, reflection_fields: ['user_id'] })
    expect(error).not.toBeNull()
  })
})

describe('last_noted_at', () => {
  test('moving a note on the board does not count as writing in the book', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { data: n } = await addNote(a, book, { quote: 'q' })
    const before = (await a.from('books').select('last_noted_at').eq('id', book).single()).data!.last_noted_at
    await new Promise((r) => setTimeout(r, 50))
    await a.from('notes').update({ x: 40, y: 40, z: 9, rotation: 3 }).eq('id', n!.id)
    const afterMove = (await a.from('books').select('last_noted_at').eq('id', book).single()).data!.last_noted_at
    expect(afterMove).toBe(before)
    await a.from('notes').update({ thought: '수정' }).eq('id', n!.id)
    const afterEdit = (await a.from('books').select('last_noted_at').eq('id', book).single()).data!.last_noted_at
    expect(afterEdit).not.toBe(before)
  })
})
