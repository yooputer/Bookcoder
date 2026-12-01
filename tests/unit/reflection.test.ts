import { expect, test } from 'vitest'
import { isAnswered } from '@/lib/reflection'

const base = { emotions: [], impressive: null, tell_others: null, remember: null, recommend: null, recommend_to: null }

test('isAnswered: empty emotions and blank text are unanswered', () => {
  expect(isAnswered(base, 'emotions')).toBe(false)
  expect(isAnswered({ ...base, impressive: '  ' }, 'impressive')).toBe(false)
  expect(isAnswered({ ...base, emotions: ['감동'] }, 'emotions')).toBe(true)
})

test('isAnswered: recommend=false counts as an answer', () => {
  expect(isAnswered({ ...base, recommend: false }, 'recommend')).toBe(true)
  expect(isAnswered(base, 'recommend')).toBe(false)
})
