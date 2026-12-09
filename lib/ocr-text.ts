export function cleanOcrText(raw: string): string {
  return raw
    .replace(/-\s*\n\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parsePageNumber(raw: string): number | null {
  const m = raw.match(/(?:^|\s)(\d{1,4})(?=\s|$)/)
  const n = m ? Number(m[1]) : 0
  return n > 0 ? n : null
}
