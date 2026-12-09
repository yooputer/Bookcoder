// Browser-only OCR. The photo never leaves the device: only Tesseract's
// language data is downloaded.
import type { Region } from '@/lib/flag'
import { cleanOcrText, parsePageNumber } from '@/lib/ocr-text'

export async function loadPhoto(file: File, maxSide = 2000): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return canvas
}

const PAGE_BAND = 0.08

export async function recognize(
  photo: HTMLCanvasElement,
  regions: Region[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ texts: string[]; page: number | null }> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('kor+eng')
  const W = photo.width
  const H = photo.height
  const total = regions.length + 1
  try {
    const texts: string[] = []
    for (const r of regions) {
      const rectangle = {
        left: Math.round((r.x / 100) * W),
        top: Math.round((r.y / 100) * H),
        width: Math.max(1, Math.round((r.w / 100) * W)),
        height: Math.max(1, Math.round((r.h / 100) * H)),
      }
      const { data } = await worker.recognize(photo, { rectangle })
      texts.push(cleanOcrText(data.text))
      onProgress?.(texts.length, total)
    }

    await worker.setParameters({ tessedit_char_whitelist: '0123456789' })
    const band = Math.round(H * PAGE_BAND)
    let page: number | null = null
    for (const top of [0, H - band]) {
      const { data } = await worker.recognize(photo, { rectangle: { left: 0, top, width: W, height: band } })
      page = parsePageNumber(data.text)
      if (page) break
    }
    onProgress?.(total, total)
    return { texts, page }
  } finally {
    await worker.terminate()
  }
}
