import type { Book } from '@/lib/types'

export default function Cover({ book, className = '' }: { book: Pick<Book, 'title' | 'thumbnail_url'>; className?: string }) {
  return book.thumbnail_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={book.thumbnail_url} alt="" className={`aspect-[3/4] w-full rounded object-cover shadow ${className}`} />
  ) : (
    <div className={`flex aspect-[3/4] w-full items-center justify-center rounded bg-neutral-200 p-2 text-center text-xs text-neutral-600 shadow ${className}`}>
      {book.title}
    </div>
  )
}
