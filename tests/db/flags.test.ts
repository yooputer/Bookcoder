import { describe, expect, test } from 'vitest'
import { addBook, addFlag, createUser } from './helpers'

describe('flags', () => {
  test('user cannot read another user flags', async () => {
    const a = await createUser()
    const b = await createUser()
    const book = await addBook(a)
    const { error } = await addFlag(a, book)
    expect(error).toBeNull()
    const { data } = await b.from('flags').select()
    expect(data).toEqual([])
  })

  test('user cannot add flag to another user book', async () => {
    const a = await createUser()
    const b = await createUser()
    const book = await addBook(a)
    const { error } = await addFlag(b, book)
    expect(error).not.toBeNull()
  })

  test('flag needs page > 0 and y in 0..100', async () => {
    const a = await createUser()
    const book = await addBook(a)
    expect((await addFlag(a, book, { page: 0 })).error).not.toBeNull()
    expect((await addFlag(a, book, { y: 101 })).error).not.toBeNull()
    expect((await addFlag(a, book, { page: null })).error).not.toBeNull()
  })

  test('empty text and null tag accepted', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const { data, error } = await addFlag(a, book, { page: 3, y: 10 })
    expect(error).toBeNull()
    expect(data.text).toBe('')
    expect(data.tag).toBeNull()
  })

  test('no flag limit', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const rows = Array.from({ length: 60 }, (_, i) => ({ book_id: book, page: i + 1, y: 50 }))
    const { error } = await a.from('flags').insert(rows)
    expect(error).toBeNull()
    const { count } = await a.from('flags').select('*', { count: 'exact', head: true }).eq('book_id', book)
    expect(count).toBe(60)
  })

  test('flag insert sets books.last_noted_at', async () => {
    const a = await createUser()
    const book = await addBook(a)
    const before = (await a.from('books').select('last_noted_at').eq('id', book).single()).data!.last_noted_at
    expect(before).toBeNull()
    await addFlag(a, book)
    const after = (await a.from('books').select('last_noted_at').eq('id', book).single()).data!.last_noted_at
    expect(after).not.toBeNull()
  })

  test('page_count must be positive', async () => {
    const a = await createUser()
    const book = await addBook(a)
    expect((await a.from('books').update({ page_count: 0 }).eq('id', book)).error).not.toBeNull()
    expect((await a.from('books').update({ page_count: 320 }).eq('id', book)).error).toBeNull()
  })
})
