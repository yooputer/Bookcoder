import { expect, test } from 'vitest'
import { cleanOcrText, parsePageNumber } from '@/lib/ocr-text'

test('cleanOcrText joins broken lines into one sentence', () => {
  expect(cleanOcrText('밑줄 긋고\n싶은 문장')).toBe('밑줄 긋고 싶은 문장')
})

test('cleanOcrText rejoins words hyphenated across lines', () => {
  expect(cleanOcrText('inter-\nnational')).toBe('international')
})

test('cleanOcrText collapses whitespace and trims', () => {
  expect(cleanOcrText('  a   b \n\n c ')).toBe('a b c')
})

test('parsePageNumber takes the first standalone 1-4 digit number', () => {
  expect(parsePageNumber('  127 ')).toBe(127)
  expect(parsePageNumber('12 7')).toBe(12)
})

test('parsePageNumber rejects empty, zero and too-long numbers', () => {
  expect(parsePageNumber('')).toBeNull()
  expect(parsePageNumber('0')).toBeNull()
  expect(parsePageNumber('12345')).toBeNull()
})
