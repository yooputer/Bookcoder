'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Moveable from 'react-moveable'
import { createClient } from '@/lib/supabase/client'
import { clampRect } from '@/lib/note'
import { tagLabel } from '@/lib/tags'
import { inkFor } from '@/lib/palette'
import type { Note } from '@/lib/types'

type Props = {
  notes: Note[]
  publicIds: Set<string>
  onOpen(n: Note): void
  onSaved(n: Note): void
  className?: string
}

const rotationOf = (el: HTMLElement) => parseFloat(/rotate\((-?[\d.]+)deg\)/.exec(el.style.transform)?.[1] ?? '0')

// Desktop board: every note on one screen, positions/sizes stored as % of the board.
export default function NoteBoard({ notes, publicIds, onOpen, onSaved, className = '' }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<string, HTMLDivElement>())
  const [selected, setSelected] = useState<string | null>(null)
  const target = selected ? els.current.get(selected) ?? null : null
  const maxZ = notes.reduce((m, n) => Math.max(m, n.z), 0)

  async function persist(note: Note, el: HTMLElement) {
    const b = board.current!.getBoundingClientRect()
    const rect = clampRect({
      x: (el.offsetLeft / b.width) * 100,
      y: (el.offsetTop / b.height) * 100,
      w: (el.offsetWidth / b.width) * 100,
      h: (el.offsetHeight / b.height) * 100,
    })
    const next = { ...rect, rotation: Math.round(rotationOf(el) * 10) / 10, z: note.z }
    // re-apply as % so the DOM matches what is stored (and clamped)
    Object.assign(el.style, { left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` })
    onSaved({ ...note, ...next })
    const { error } = await createClient().from('notes').update(next).eq('id', note.id)
    if (error) onSaved(note) // revert on failure
  }

  function bringToFront(note: Note) {
    if (note.z === maxZ && notes.filter((n) => n.z === maxZ).length === 1) return
    const z = maxZ + 1
    onSaved({ ...note, z })
    createClient().from('notes').update({ z }).eq('id', note.id).then()
  }

  const selectedNote = notes.find((n) => n.id === selected)

  return (
    <div
      ref={board}
      onPointerDown={(e) => e.target === board.current && setSelected(null)}
      className={`relative isolate min-h-0 select-none flex-1 overflow-hidden ${className}`}
    >
      {notes.length === 0 && (
        <p className="absolute inset-0 flex items-center justify-center text-neutral-500">
          읽다가 마음에 걸리는 곳이 있으면 + 를 눌러 포스트잇을 붙여 보세요.
        </p>
      )}
      {notes.map((n) => (
        <div
          key={n.id}
          ref={(el) => {
            if (el) els.current.set(n.id, el)
            else els.current.delete(n.id)
          }}
          onPointerDown={() => {
            setSelected(n.id)
            bringToFront(n)
          }}
          onDoubleClick={() => onOpen(n)}
          className="absolute cursor-grab select-none overflow-hidden rounded-sm shadow-md"
          style={{
            left: `${n.x}%`,
            top: `${n.y}%`,
            width: `${n.w}%`,
            height: `${n.h}%`,
            transform: `rotate(${n.rotation}deg)`,
            zIndex: n.z,
            background: n.color,
            color: inkFor(n.color),
            containerType: 'size',
            fontSize: 'clamp(9px, 9cqh, 16px)',
          }}
        >
          <FitText>
            <span className="flex items-center gap-1 text-[0.85em] font-semibold">
              {n.tag && <span className="truncate">{tagLabel(n.tag)}</span>}
              <span className="flex-1" />
              {n.page && <span className="font-normal opacity-70">p.{n.page}</span>}
              {publicIds.has(n.id) && <span title="공개 중">🔗</span>}
            </span>
            {n.quote && <span className="whitespace-pre-wrap break-words italic leading-snug">{n.quote}</span>}
            {n.thought && <span className="whitespace-pre-wrap break-words leading-snug">{n.thought}</span>}
          </FitText>
        </div>
      ))}

      {target && selectedNote && (
        <Moveable
          key={selected}
          target={target}
          container={board.current}
          draggable
          resizable
          rotatable
          origin={false}
          throttleDrag={0}
          snappable
          bounds={{ left: 0, top: 0, right: 0, bottom: 0, position: 'css' }}
          onDrag={({ target, left, top }) => {
            target.style.left = `${left}px`
            target.style.top = `${top}px`
          }}
          onResize={({ target, width, height, drag }) => {
            target.style.width = `${width}px`
            target.style.height = `${height}px`
            target.style.left = `${drag.left}px`
            target.style.top = `${drag.top}px`
          }}
          onRotate={({ target, transform }) => {
            target.style.transform = transform
          }}
          onDragEnd={({ target, isDrag }) => isDrag && persist(selectedNote, target as HTMLElement)}
          onResizeEnd={({ target, isDrag }) => isDrag && persist(selectedNote, target as HTMLElement)}
          onRotateEnd={({ target, isDrag }) => isDrag && persist(selectedNote, target as HTMLElement)}
        />
      )}
    </div>
  )
}

// Shrinks text until the whole note content fits its box (so quotes are never cut with "…").
// ponytail: below MIN_SCALE text would be unreadable, so the note scrolls instead.
const MIN_SCALE = 0.5

function FitText({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = inner.current!
    const box = el.parentElement!
    const fit = () => {
      let lo = MIN_SCALE
      let hi = 1
      el.style.fontSize = '1em'
      if (el.scrollHeight <= box.clientHeight) return
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2
        el.style.fontSize = `${mid}em`
        if (el.scrollHeight <= box.clientHeight) lo = mid
        else hi = mid
      }
      el.style.fontSize = `${lo}em`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  })

  return (
    <div ref={inner} className="flex h-full flex-col gap-[0.3em] overflow-y-auto p-[0.6em]">
      {children}
    </div>
  )
}
