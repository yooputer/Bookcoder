import { expect, test } from 'vitest'
import { MAX_NOTES, clampRect, isNoteEmpty, nextSlot, type Rect } from '@/lib/note'

test('MAX_NOTES is 50', () => {
  expect(MAX_NOTES).toBe(50)
})

test('isNoteEmpty: whitespace-only text counts as empty', () => {
  expect(isNoteEmpty({ quote: '  ', thought: '' })).toBe(true)
  expect(isNoteEmpty({ tag: null, quote: null, thought: null })).toBe(true)
  expect(isNoteEmpty({ tag: 'why' })).toBe(false)
  expect(isNoteEmpty({ thought: '생각' })).toBe(false)
})

test('nextSlot fills a 10x5 grid left-to-right, top-to-bottom', () => {
  expect(nextSlot([])).toMatchObject({ x: 0.5, y: 1, w: 9, h: 18 })
  const first: Rect = { x: 0.5, y: 1, w: 9, h: 18 }
  expect(nextSlot([first])).toMatchObject({ x: 10.5, y: 1 })
})

test('nextSlot wraps to next row after 10 cells', () => {
  const row = Array.from({ length: 10 }, (_, i) => ({ x: i * 10 + 0.5, y: 1, w: 9, h: 18 }))
  expect(nextSlot(row)).toMatchObject({ x: 0.5, y: 21 })
})

test('nextSlot treats a cell as taken when an existing note center lies in it', () => {
  // centre at (5+2, 1+4) = inside cell 0 even though x is not the grid x
  expect(nextSlot([{ x: 5, y: 1, w: 4, h: 8 }])).toMatchObject({ x: 10.5, y: 1 })
})

test('nextSlot rotation within [-4, 4]', () => {
  for (let i = 0; i < 50; i++) {
    const r = nextSlot([]).rotation
    expect(r).toBeGreaterThanOrEqual(-4)
    expect(r).toBeLessThanOrEqual(4)
  }
})

test('nextSlot returns a valid in-board rect even when all 50 cells are taken', () => {
  const all = Array.from({ length: 50 }, (_, i) => ({ x: (i % 10) * 10 + 0.5, y: Math.floor(i / 10) * 20 + 1, w: 9, h: 18 }))
  expect(nextSlot(all)).toMatchObject({ x: 90.5, y: 81, w: 9, h: 18 })
})

test('clampRect keeps note fully inside 0..100', () => {
  expect(clampRect({ x: 95, y: -5, w: 10, h: 20 })).toEqual({ x: 90, y: 0, w: 10, h: 20 })
  expect(clampRect({ x: -3, y: 90, w: 10, h: 20 })).toEqual({ x: 0, y: 80, w: 10, h: 20 })
})

test('clampRect enforces min size 5x8 and max 50x60', () => {
  expect(clampRect({ x: 0, y: 0, w: 1, h: 1 })).toEqual({ x: 0, y: 0, w: 5, h: 8 })
  expect(clampRect({ x: 0, y: 0, w: 80, h: 90 })).toEqual({ x: 0, y: 0, w: 50, h: 60 })
})
