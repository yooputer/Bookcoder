export type Palette = { palette: string[]; default_color: string }

export const MAX_COLORS = 8
export const DEFAULT_PALETTE: Palette = {
  palette: ['#F7A8B8', '#A8D8EA', '#FCE38A'],
  default_color: '#F7A8B8',
}

export function addColor(p: Palette, hex: string): Palette {
  const c = hex.toUpperCase()
  if (p.palette.includes(c) || p.palette.length >= MAX_COLORS) return p
  return { ...p, palette: [...p.palette, c] }
}

export function removeColor(p: Palette, hex: string): Palette {
  if (p.palette.length <= 1) return p
  const palette = p.palette.filter((c) => c !== hex)
  return { palette, default_color: palette.includes(p.default_color) ? p.default_color : palette[0] }
}

export function setDefault(p: Palette, hex: string): Palette {
  return p.palette.includes(hex) ? { ...p, default_color: hex } : p
}

// Readable text color for a note background (WCAG relative luminance).
export function inkFor(hex: string): '#ffffff' | '#1f1f1f' {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18 ? '#ffffff' : '#1f1f1f'
}
