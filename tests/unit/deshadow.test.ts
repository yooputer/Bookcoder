import { expect, test } from 'vitest'
import { flattenShadows } from '@/lib/deshadow'

// 60x60 page: background fades from 240 (left) to 90 (right, in shadow); one dark 2px "stroke" in the shadow.
function page(W = 60, H = 60) {
  const g = new Uint8ClampedArray(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) g[y * W + x] = Math.round(240 - (150 * x) / (W - 1))
  for (let y = 28; y < 32; y++) for (let x = 48; x < 50; x++) g[y * W + x] = 30
  for (let y = 118; y < 122; y++) for (let x = 200; x < 202; x++) if (W > 200) g[y * W + x] = 30
  return { g, W, H }
}

test('flattenShadows evens out a shadowed background', () => {
  const { g, W, H } = page()
  const out = flattenShadows(g, W, H, 6)
  const left = out[10 * W + 5]
  const right = out[10 * W + 55]
  expect(Math.abs(left - right)).toBeLessThan(40) // was 150 apart
  expect(right).toBeGreaterThan(200)
})

test('flattenShadows keeps text in the shadow dark', () => {
  const { g, W, H } = page()
  const out = flattenShadows(g, W, H, 6)
  expect(out[30 * W + 48]).toBeLessThan(110)
  expect(out[30 * W + 48]).toBeLessThan(out[10 * W + 48] - 100)
})

test('flattenShadows works on the downscaled grid used for big photos', () => {
  const { g, W, H } = page(240, 240)
  const out = flattenShadows(g, W, H, 24) // k = 6, same radius-to-page ratio as above
  expect(Math.abs(out[10 * W + 20] - out[10 * W + 220])).toBeLessThan(40)
  expect(out[120 * W + 200]).toBeLessThan(out[10 * W + 200] - 100)
})
