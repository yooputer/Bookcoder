// Words recognized on a page photo, positioned in % of the photo, in reading order.
export type OcrWord = { text: string; x: number; y: number; w: number; h: number; line: number }

type Bbox = { x0: number; y0: number; x1: number; y1: number }
type Piece = { text: string; bbox: Bbox }
type BlockLike = { paragraphs: { lines: { text?: string; words: Piece[] }[] }[] }

// Tesseract's line text is spaced right, but for Hangul its word boxes are often single syllables.
// Glue pieces back into the line's real words; if they don't line up, keep the pieces.
function mergePieces(text: string, pieces: Piece[]): Piece[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  const out: Piece[] = []
  let i = 0
  for (const t of tokens) {
    let acc = ''
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    while (i < pieces.length && acc.length < t.length) {
      const p = pieces[i++]
      acc += p.text
      box.x0 = Math.min(box.x0, p.bbox.x0)
      box.y0 = Math.min(box.y0, p.bbox.y0)
      box.x1 = Math.max(box.x1, p.bbox.x1)
      box.y1 = Math.max(box.y1, p.bbox.y1)
    }
    if (acc !== t) return pieces
    out.push({ text: t, bbox: box })
  }
  return i === pieces.length ? out : pieces
}

export function flattenBlocks(blocks: BlockLike[], W: number, H: number): OcrWord[] {
  const out: OcrWord[] = []
  let line = 0
  for (const b of blocks)
    for (const p of b.paragraphs)
      for (const l of p.lines) {
        const pieces = l.words.map((w) => ({ text: w.text.trim(), bbox: w.bbox })).filter((w) => w.text)
        if (!pieces.length) continue
        for (const wd of l.text ? mergePieces(l.text, pieces) : pieces) {
          const { x0, y0, x1, y1 } = wd.bbox
          out.push({ text: wd.text, x: (x0 / W) * 100, y: (y0 / H) * 100, w: ((x1 - x0) / W) * 100, h: ((y1 - y0) / H) * 100, line })
        }
        line++
      }
  return out
}

// Word under the point, or the nearest one within `tol` %, else -1.
export function wordAt(words: OcrWord[], x: number, y: number, tol = 1): number {
  let best = -1
  let bestD = tol
  words.forEach((w, i) => {
    const dx = Math.max(w.x - x, 0, x - (w.x + w.w))
    const dy = Math.max(w.y - y, 0, y - (w.y + w.h))
    const d = Math.hypot(dx, dy)
    if (d <= bestD) {
      best = i
      bestD = d
    }
  })
  return best
}

const span = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)] as const

export function rangeText(words: OcrWord[], a: number, b: number): string {
  const [lo, hi] = span(a, b)
  let out = ''
  for (let i = lo; i <= hi; i++) {
    const w = words[i]
    const prev = words[i - 1]
    if (i === lo) out = w.text
    else if (prev.line !== w.line) out = out.endsWith('-') ? out.slice(0, -1) + w.text : out + ' ' + w.text
    else out += ' ' + w.text
  }
  return out
}

export function rangeY(words: OcrWord[], a: number, b: number): number {
  const [lo, hi] = span(a, b)
  const sel = words.slice(lo, hi + 1)
  const top = Math.min(...sel.map((w) => w.y))
  const bottom = Math.max(...sel.map((w) => w.y + w.h))
  return (top + bottom) / 2
}

// One highlight rectangle per line of the selection.
export function rangeBoxes(words: OcrWord[], a: number, b: number): { x: number; y: number; w: number; h: number }[] {
  const [lo, hi] = span(a, b)
  const byLine = new Map<number, OcrWord[]>()
  for (const w of words.slice(lo, hi + 1)) byLine.set(w.line, [...(byLine.get(w.line) ?? []), w])
  return [...byLine.values()].map((ws) => {
    const x = Math.min(...ws.map((w) => w.x))
    const y = Math.min(...ws.map((w) => w.y))
    return { x, y, w: Math.max(...ws.map((w) => w.x + w.w)) - x, h: Math.max(...ws.map((w) => w.y + w.h)) - y }
  })
}

export function markAtWord(marks: { a: number; b: number }[], i: number): number {
  for (let m = marks.length - 1; m >= 0; m--) {
    const [lo, hi] = span(marks[m].a, marks[m].b)
    if (i >= lo && i <= hi) return m
  }
  return -1
}

// Page number: a lone 1-4 digit word in the bottom margin, else the top margin.
export function pageFromWords(words: OcrWord[], band = 10): number | null {
  const nums = words.filter((w) => /^\d{1,4}$/.test(w.text) && Number(w.text) > 0)
  const mid = (w: OcrWord) => w.y + w.h / 2
  const hit = nums.find((w) => mid(w) > 100 - band) ?? nums.find((w) => mid(w) < band)
  return hit ? Number(hit.text) : null
}
