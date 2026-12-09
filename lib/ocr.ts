// Browser-only OCR. The photo never leaves the device: only Tesseract's
// language data is downloaded.
import { flattenShadows } from '@/lib/deshadow'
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

// Current video frame as a canvas, longest side capped like loadPhoto.
export function grabFrame(video: HTMLVideoElement, maxSide = 2000): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas
}

// Grayscale copy with shadows evened out, for OCR only (the user still sees the original).
export function deshadow(photo: HTMLCanvasElement): HTMLCanvasElement {
  const { width: W, height: H } = photo
  const img = photo.getContext('2d')!.getImageData(0, 0, W, H)
  const px = img.data
  const gray = new Uint8ClampedArray(W * H)
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]
  // ponytail: radius tuned for a page filling the frame; closer crops may want a smaller one
  const flat = flattenShadows(gray, W, H, Math.round(Math.max(W, H) / 40))
  for (let i = 0; i < flat.length; i++) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = flat[i]
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  out.getContext('2d')!.putImageData(img, 0, 0)
  return out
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
    const { data } = await worker.recognize(deshadow(photo), {}, { blocks: true })
    const words = flattenBlocks(data.blocks ?? [], photo.width, photo.height)
    return { words, page: pageFromWords(words) }
  } finally {
    if (!signal?.aborted) await worker.terminate()
  }
}
