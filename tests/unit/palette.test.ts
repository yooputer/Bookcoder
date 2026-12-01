import { expect, test } from 'vitest'
import { DEFAULT_PALETTE, MAX_COLORS, addColor, inkFor, removeColor, setDefault, type Palette } from '@/lib/palette'

const p = (palette: string[], default_color = palette[0]): Palette => ({ palette, default_color })

test('default palette is pink, blue, yellow with pink default', () => {
  expect(DEFAULT_PALETTE).toEqual(p(['#F7A8B8', '#A8D8EA', '#FCE38A'], '#F7A8B8'))
})

test('addColor appends, ignores duplicate, caps at 8', () => {
  expect(addColor(p(['#111111']), '#222222').palette).toEqual(['#111111', '#222222'])
  expect(addColor(p(['#111111']), '#111111').palette).toEqual(['#111111'])
  const full = p(Array.from({ length: MAX_COLORS }, (_, i) => `#00000${i}`))
  expect(addColor(full, '#ffffff').palette).toHaveLength(8)
})

test('addColor normalizes hex to uppercase so duplicates match', () => {
  expect(addColor(p(['#AABBCC']), '#aabbcc').palette).toEqual(['#AABBCC'])
})

test('removeColor keeps at least one color', () => {
  expect(removeColor(p(['#111111']), '#111111').palette).toEqual(['#111111'])
})

test('removing default color makes first remaining the default', () => {
  expect(removeColor(p(['#111111', '#222222', '#333333'], '#222222'), '#222222'))
    .toEqual(p(['#111111', '#333333'], '#111111'))
})

test('setDefault ignores color not in palette', () => {
  expect(setDefault(p(['#111111', '#222222']), '#999999').default_color).toBe('#111111')
  expect(setDefault(p(['#111111', '#222222']), '#222222').default_color).toBe('#222222')
})

test('inkFor picks white text on dark colors and dark text on light colors', () => {
  expect(inkFor('#222222')).toBe('#ffffff')
  expect(inkFor('#1E3A8A')).toBe('#ffffff')
  expect(inkFor('#FCE38A')).toBe('#1f1f1f')
  expect(inkFor('#A8D8EA')).toBe('#1f1f1f')
})
