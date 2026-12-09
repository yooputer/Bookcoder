'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Cover from '@/app/Cover'
import { createClient } from '@/lib/supabase/client'
import { MAX_NOTES } from '@/lib/note'
import type { Palette } from '@/lib/palette'
import type { Book, Flag, Note } from '@/lib/types'
import Book3D from './Book3D'
import FlagCapture from './FlagCapture'
import FlagSheet from './FlagSheet'
import NoteBoard from './NoteBoard'
import NoteList from './NoteList'
import NoteSheet from './NoteSheet'

type Props = { book: Book; initialNotes: Note[]; initialFlags: Flag[]; palette: Palette; publicIds: string[] }

export default function BookView({ book, initialNotes, initialFlags, palette, publicIds }: Props) {
  const router = useRouter()
  const [notes, setNotes] = useState(initialNotes)
  const [status, setStatus] = useState(book.status)
  const [flags, setFlags] = useState(initialFlags)
  const [photo, setPhoto] = useState<File | null>(null)
  const [view, setView] = useState<'notes' | 'flags'>('notes')
  const [pageCount, setPageCount] = useState(book.page_count)
  const [openFlag, setOpenFlag] = useState<Flag | null>(null)
  const lastPage = flags.reduce<Flag | null>((a, f) => (!a || f.created_at > a.created_at ? f : a), null)?.page ?? null
  // undefined = closed, null = new note, Note = editing
  const [editing, setEditing] = useState<Note | null | undefined>(undefined)
  const full = notes.length >= MAX_NOTES
  const pub = new Set(publicIds)

  async function toggleStatus() {
    const next = status === 'reading' ? 'finished' : 'reading'
    const { error } = await createClient().from('books').update({ status: next }).eq('id', book.id)
    if (error) return alert('상태를 바꾸지 못했어요')
    setStatus(next)
    if (next === 'finished') router.push(`/books/${book.id}/reflect`)
  }

  function onSaved(n: Note) {
    setNotes((ns) => (ns.some((x) => x.id === n.id) ? ns.map((x) => (x.id === n.id ? n : x)) : [...ns, n]))
  }

  return (
    <div className="flex min-h-[calc(100dvh-3rem)] flex-col md:h-[calc(100dvh-3rem)] md:overflow-hidden">
      <header className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3">
        <Cover book={book} className="!w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold">{book.title}</h1>
          <p className="truncate text-xs text-neutral-500">{book.authors.join(', ')}</p>
        </div>
        <span className="text-xs tabular-nums text-neutral-500">{notes.length}/{MAX_NOTES}</span>
      </header>
      <div className="flex gap-2 overflow-x-auto px-4 py-2 text-sm">
        <button onClick={() => setView('notes')} aria-pressed={view === 'notes'} className={`chip ${view === 'notes' ? 'chip-on' : ''}`}>
          포스트잇
        </button>
        <button onClick={() => setView('flags')} aria-pressed={view === 'flags'} className={`chip ${view === 'flags' ? 'chip-on' : ''}`}>
          3D 책 · {flags.length}
        </button>
        <span className="mx-1 border-l border-neutral-200" />
        <button onClick={toggleStatus} className="chip">
          {status === 'reading' ? '다 읽었어요' : '다시 읽는 중으로'}
        </button>
        <Link href={`/books/${book.id}/reflect`} className="chip">마무리 질문</Link>
        <Link href={`/books/${book.id}/summary`} className="chip">요약 페이지</Link>
      </div>

      {view === 'notes' ? (
        <>
          <NoteList notes={notes} publicIds={pub} onOpen={setEditing} className="md:hidden" />
          <NoteBoard notes={notes} publicIds={pub} onOpen={setEditing} onSaved={onSaved} className="hidden md:block" />
        </>
      ) : (
        <Book3D book={book} pageCount={pageCount} flags={flags} onOpen={setOpenFlag} onPageCount={setPageCount} />
      )}
      {openFlag && (
        <FlagSheet
          flag={openFlag}
          onClose={() => setOpenFlag(null)}
          onSaved={(f) => setFlags((fs) => fs.map((x) => (x.id === f.id ? f : x)))}
          onDeleted={(id) => setFlags((fs) => fs.filter((x) => x.id !== id))}
        />
      )}

      {view === 'notes' && (
        <button
          onClick={() => !full && setEditing(null)}
          disabled={full}
          aria-label="포스트잇 추가"
          className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-6 z-30 h-14 w-14 rounded-full bg-neutral-900 text-3xl text-white shadow-lg disabled:opacity-30"
        >
          +
        </button>
      )}
      <label
        aria-label="사진으로 플래그 붙이기"
        className={`fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] ${view === 'notes' ? 'right-24' : 'right-6'} z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-2xl shadow-lg ring-1 ring-neutral-200`}
      >
        📷
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            setPhoto(e.target.files?.[0] ?? null)
            e.target.value = ''
          }}
        />
      </label>
      {photo && (
        <FlagCapture
          bookId={book.id}
          file={photo}
          lastPage={lastPage}
          onClose={() => setPhoto(null)}
          onSaved={(fs) => setFlags((x) => [...x, ...fs])}
        />
      )}
      {view === 'notes' && full && (
        <p className="fixed bottom-24 right-6 z-30 rounded bg-neutral-800 px-2 py-1 text-xs text-white">50장이 최대예요</p>
      )}

      {editing !== undefined && (
        <NoteSheet
          bookId={book.id}
          palette={palette}
          note={editing ?? undefined}
          publicIds={pub}
          existing={notes}
          onClose={() => setEditing(undefined)}
          onSaved={onSaved}
          onDeleted={(id) => setNotes((ns) => ns.filter((x) => x.id !== id))}
        />
      )}
    </div>
  )
}
