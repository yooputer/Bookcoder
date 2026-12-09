// Browser-only OCR. The photo never leaves the device: only Tesseract's
// language data is downloaded.
import { flattenBlocks, pageFromWords, type OcrWord } from '@/lib/words'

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

// Reads the whole page once; the photo stays in this tab.
export async function readPage(
  photo: HTMLCanvasElement,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal,
): Promise<{ words: OcrWord[]; page: number | null }> {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('kor+eng', 1, {
    logger: (m) => m.status === 'recognizing text' && onProgress?.(Math.round(m.progress * 100)),
  })
  // Leaving the screen stops the work instead of letting it finish in the background.
  signal?.addEventListener('abort', () => worker.terminate())
  try {
    const { data } = await worker.recognize(photo, {}, { blocks: true })
    const words = flattenBlocks(data.blocks ?? [], photo.width, photo.height)
    return { words, page: pageFromWords(words) }
  } finally {
    if (!signal?.aborted) await worker.terminate()
  }
}
