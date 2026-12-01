import type { Book } from './types'

export type KakaoDoc = { title: string; authors: string[]; publisher: string; isbn: string; thumbnail: string }
export type BookInput = Pick<Book, 'title' | 'authors' | 'publisher' | 'isbn' | 'thumbnail_url'>

export function mapKakaoDoc(doc: KakaoDoc): BookInput {
  const isbns = doc.isbn.split(' ').filter(Boolean)
  return {
    title: doc.title,
    authors: doc.authors,
    publisher: doc.publisher || null,
    isbn: isbns.find((s) => s.length === 13) ?? isbns[0] ?? null,
    thumbnail_url: doc.thumbnail || null,
  }
}
