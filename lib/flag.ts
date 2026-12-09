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
