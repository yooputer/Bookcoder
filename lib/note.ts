export const MAX_NOTES = 50

export type Rect = { x: number; y: number; w: number; h: number }

export function isNoteEmpty(n: { tag?: string | null; quote?: string | null; thought?: string | null }): boolean {
  return !n.tag && !n.quote?.trim() && !n.thought?.trim()
}

// Board is a 10 x 5 grid of cells (10% x 20%), one cell per note at most 50.
const COLS = 10
const ROWS = 5
const CELL_W = 100 / COLS
const CELL_H = 100 / ROWS

export function nextSlot(existing: Rect[]): Rect & { rotation: number } {
  const taken = new Set(
    existing.map((r) => {
      const col = Math.min(COLS - 1, Math.max(0, Math.floor((r.x + r.w / 2) / CELL_W)))
      const row = Math.min(ROWS - 1, Math.max(0, Math.floor((r.y + r.h / 2) / CELL_H)))
      return row * COLS + col
    }),
  )
  let cell = 0
  while (cell < COLS * ROWS - 1 && taken.has(cell)) cell++
  return {
    x: (cell % COLS) * CELL_W + 0.5,
    y: Math.floor(cell / COLS) * CELL_H + 1,
    w: 9,
    h: 18,
    rotation: Math.round((Math.random() * 8 - 4) * 10) / 10,
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function clampRect(r: Rect): Rect {
  const w = clamp(r.w, 5, 50)
  const h = clamp(r.h, 8, 60)
  return { x: clamp(r.x, 0, 100 - w), y: clamp(r.y, 0, 100 - h), w, h }
}
