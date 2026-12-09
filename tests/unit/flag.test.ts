import { expect, test } from 'vitest'
import { bookTotal, flagDepth, groupCounts, isTinyRegion, markAt, normalizeRegion, regionY, tagGroup } from '@/lib/flag'

test('tagGroup maps tag keys to their group', () => {
  expect(tagGroup('why')).toBe('curious')
  expect(tagGroup('moved')).toBe('agree')
  expect(tagGroup('bored')).toBe('against')
  expect(tagGroup(null)).toBe('none')
  expect(tagGroup('unknown')).toBe('none')
})

test('bookTotal prefers page_count, then highest flagged page, then 1', () => {
  expect(bookTotal(300, [10])).toBe(300)
  expect(bookTotal(null, [12, 250, 40])).toBe(250)
  expect(bookTotal(null, [])).toBe(1)
})

test('flagDepth is page share of the book, clamped to 0..100', () => {
  expect(flagDepth(150, 300)).toBe(50)
  expect(flagDepth(400, 300)).toBe(100)
  expect(flagDepth(0, 300)).toBe(0)
})

test('groupCounts counts flags per tag group', () => {
  expect(groupCounts([{ tag: 'why' }, { tag: 'yes' }, { tag: null }, { tag: 'like' }])).toEqual({
    curious: 1, agree: 2, against: 0, none: 1,
  })
})

test('isTinyRegion drops accidental taps', () => {
  expect(isTinyRegion({ x: 0, y: 0, w: 2, h: 10 })).toBe(true)
  expect(isTinyRegion({ x: 0, y: 0, w: 10, h: 1 })).toBe(true)
  expect(isTinyRegion({ x: 0, y: 0, w: 10, h: 5 })).toBe(false)
})

test('regionY is the vertical centre', () => {
  expect(regionY({ x: 0, y: 40, w: 10, h: 10 })).toBe(45)
})

test('normalizeRegion handles any drag direction and clamps to the photo', () => {
  expect(normalizeRegion(60, 50, 20, 30)).toEqual({ x: 20, y: 30, w: 40, h: 20 })
  expect(normalizeRegion(-5, 10, 110, 20)).toEqual({ x: 0, y: 10, w: 100, h: 10 })
})

test('markAt returns the topmost region under the point, or -1', () => {
  const big = { x: 10, y: 10, w: 60, h: 40 }
  const inner = { x: 20, y: 20, w: 20, h: 5 }
  expect(markAt([big, inner], 25, 22)).toBe(1)
  expect(markAt([big, inner], 50, 40)).toBe(0)
  expect(markAt([big, inner], 90, 90)).toBe(-1)
})
