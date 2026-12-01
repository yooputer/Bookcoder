import { expect, test } from 'vitest'
import { safeNext } from '@/lib/safe-next'

test('safeNext keeps relative paths', () => {
  expect(safeNext('/books/1?x=2')).toBe('/books/1?x=2')
})

test('safeNext blocks external and protocol-relative targets', () => {
  expect(safeNext('https://evil.com')).toBe('/')
  expect(safeNext('//evil.com')).toBe('/')
  expect(safeNext('/\\evil.com')).toBe('/')
  expect(safeNext(undefined)).toBe('/')
})
