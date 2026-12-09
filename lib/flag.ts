import { TAG_GROUPS } from '@/lib/tags'

export type FlagGroup = 'curious' | 'agree' | 'against' | 'none'

export const FLAG_COLORS: Record<FlagGroup, string> = {
  curious: '#8AB6F0',
  agree: '#F7A8B8',
  against: '#F5BE7A',
  none: '#C4C4C4',
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function tagGroup(tag: string | null): FlagGroup {
  const g = TAG_GROUPS.find((g) => g.tags.some((t) => t.key === tag))
  return (g?.key as FlagGroup | undefined) ?? 'none'
}

export function bookTotal(pageCount: number | null, pages: number[]): number {
  return pageCount ?? (pages.length ? Math.max(...pages) : 1)
}

export function flagDepth(page: number, total: number): number {
  return clamp((page / total) * 100, 0, 100)
}

export function groupCounts(flags: { tag: string | null }[]): Record<FlagGroup, number> {
  const counts: Record<FlagGroup, number> = { curious: 0, agree: 0, against: 0, none: 0 }
  for (const f of flags) counts[tagGroup(f.tag)]++
  return counts
}

// Region on the photo, in % of its width/height.
export type Region = { x: number; y: number; w: number; h: number }

export function isTinyRegion(r: Region): boolean {
  return r.w < 3 || r.h < 1.5
}

export function regionY(r: Region): number {
  return clamp(r.y + r.h / 2, 0, 100)
}

export function normalizeRegion(x1: number, y1: number, x2: number, y2: number): Region {
  const [l, r] = [clamp(Math.min(x1, x2), 0, 100), clamp(Math.max(x1, x2), 0, 100)]
  const [t, b] = [clamp(Math.min(y1, y2), 0, 100), clamp(Math.max(y1, y2), 0, 100)]
  return { x: l, y: t, w: r - l, h: b - t }
}

// Topmost (last drawn) region containing the point, or -1.
export function markAt(regions: Region[], x: number, y: number): number {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i]
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i
  }
  return -1
}
