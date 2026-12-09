// Scanner-style shadow removal: estimate the paper's brightness around each pixel
// (local max, which drops the thin dark text, then blur) and divide it out.
// Works on a grayscale buffer; `r` ≈ a few character heights.

function maxFilter(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0
      for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) m = Math.max(m, src[y * w + i])
      tmp[y * w + x] = m
    }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      let m = 0
      for (let i = Math.max(0, y - r); i <= Math.min(h - 1, y + r); i++) m = Math.max(m, tmp[i * w + x])
      out[y * w + x] = m
    }
  return out
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0
      for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++, n++) s += src[y * w + i]
      tmp[y * w + x] = s / n
    }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      let s = 0, n = 0
      for (let i = Math.max(0, y - r); i <= Math.min(h - 1, y + r); i++, n++) s += tmp[i * w + x]
      out[y * w + x] = s / n
    }
  return out
}

export function flattenShadows(gray: Uint8ClampedArray, W: number, H: number, r: number): Uint8ClampedArray {
  // Background is computed on a k-times smaller grid so big photos stay fast.
  const k = Math.max(1, Math.floor(r / 4))
  const sw = Math.ceil(W / k)
  const sh = Math.ceil(H / k)
  const small = new Float32Array(sw * sh)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = Math.floor(y / k) * sw + Math.floor(x / k)
      small[i] = Math.max(small[i], gray[y * W + x])
    }
  const rs = Math.max(1, Math.round(r / k))
  const bg = boxBlur(maxFilter(small, sw, sh, rs), sw, sh, rs)

  const out = new Uint8ClampedArray(W * H)
  for (let y = 0; y < H; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / k - 0.5))
    const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0
    for (let x = 0; x < W; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / k - 0.5))
      const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0
      const top = bg[y0 * sw + x0] * (1 - tx) + bg[y0 * sw + x1] * tx
      const bot = bg[y1 * sw + x0] * (1 - tx) + bg[y1 * sw + x1] * tx
      const b = top * (1 - ty) + bot * ty
      out[y * W + x] = (255 * gray[y * W + x]) / Math.max(b, 1)
    }
  }
  return out
}
