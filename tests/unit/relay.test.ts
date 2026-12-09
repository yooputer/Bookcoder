import { expect, test } from 'vitest'
import { captureTopic, collector, toParts } from '@/lib/relay'

test('toParts splits data into numbered parts that reassemble out of order', () => {
  const parts = toParts('p1', 'abcdefghij', 4)
  expect(parts.map((p) => p.data)).toEqual(['abcd', 'efgh', 'ij'])
  expect(parts.every((p) => p.id === 'p1' && p.n === 3)).toBe(true)
  const add = collector()
  expect(add(parts[2])).toBeNull()
  expect(add(parts[0])).toBeNull()
  expect(add(parts[0])).toBeNull() // duplicate is harmless
  expect(add(parts[1])).toBe('abcdefghij')
})

test('collector keeps two photos apart', () => {
  const add = collector()
  const a = toParts('a', 'AAAA', 2)
  const b = toParts('b', 'BBBB', 2)
  expect(add(a[0])).toBeNull()
  expect(add(b[0])).toBeNull()
  expect(add(b[1])).toBe('BBBB')
  expect(add(a[1])).toBe('AAAA')
})

test('captureTopic ties the channel to one account', () => {
  expect(captureTopic('u1', 's1')).toBe('capture:u1:s1')
})
