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
