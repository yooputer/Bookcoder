import { expect, test } from 'vitest'
import { bookTotal, flagDepth, groupCounts, tagGroup } from '@/lib/flag'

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
