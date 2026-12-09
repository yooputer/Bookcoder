import { expect, test } from 'vitest'
import { flattenBlocks, markAtWord, pageFromWords, rangeBoxes, rangeText, rangeY, wordAt, type OcrWord } from '@/lib/words'

const w = (text: string, x: number, y: number, line: number, wd = 10, h = 4): OcrWord => ({ text, x, y, w: wd, h, line })

// two lines of two words, then a footer page number
const words: OcrWord[] = [
  w('새는', 10, 20, 0), w('알에서', 25, 20, 0),
  w('나오려고', 10, 30, 1), w('투쟁한다.', 25, 30, 1),
  w('127', 48, 95, 2, 4, 2),
]

test('flattenBlocks turns tesseract blocks into % words with a running line index', () => {
  const bbox = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 })
  const blocks = [{ paragraphs: [{ lines: [
    { words: [{ text: '새는', bbox: bbox(100, 200, 200, 240) }, { text: ' ', bbox: bbox(0, 0, 0, 0) }] },
    { words: [{ text: '알은', bbox: bbox(100, 300, 200, 340) }] },
  ] }] }]
  expect(flattenBlocks(blocks, 1000, 1000)).toEqual([
    { text: '새는', x: 10, y: 20, w: 10, h: 4, line: 0 },
    { text: '알은', x: 10, y: 30, w: 10, h: 4, line: 1 },
  ])
})

test('wordAt finds the word under the point, or a near one, else -1', () => {
  expect(wordAt(words, 12, 22)).toBe(0)
  expect(wordAt(words, 35.5, 31)).toBe(3) // 0.5% right of the box: still counts
  expect(wordAt(words, 80, 60)).toBe(-1)
})

test('rangeText joins words in reading order whichever way you drag', () => {
  expect(rangeText(words, 3, 1)).toBe('알에서 나오려고 투쟁한다.')
})

test('rangeText rejoins a word hyphenated across lines', () => {
  const ws = [w('inter-', 10, 20, 0), w('national', 10, 30, 1)]
  expect(rangeText(ws, 0, 1)).toBe('international')
})

test('rangeY is the middle of the selected words', () => {
  expect(rangeY(words, 0, 3)).toBe(27) // top 20, bottom 34
})

test('rangeBoxes gives one highlight box per line', () => {
  expect(rangeBoxes(words, 1, 2)).toEqual([
    { x: 25, y: 20, w: 10, h: 4 },
    { x: 10, y: 30, w: 10, h: 4 },
  ])
})

test('markAtWord returns the last mark covering the word, or -1', () => {
  const marks = [{ a: 0, b: 3 }, { b: 2, a: 1 }]
  expect(markAtWord(marks, 2)).toBe(1)
  expect(markAtWord(marks, 3)).toBe(0)
  expect(markAtWord(marks, 4)).toBe(-1)
})

test('pageFromWords prefers a number in the bottom margin, then the top', () => {
  expect(pageFromWords(words)).toBe(127)
  const header = [w('3', 10, 2, 0, 2, 2), w('본문', 10, 50, 1), w('41', 50, 96, 2, 3, 2)]
  expect(pageFromWords(header)).toBe(41)
  expect(pageFromWords([w('12', 50, 3, 0, 3, 2), w('본문', 10, 50, 1)])).toBe(12)
  expect(pageFromWords([w('본문', 10, 50, 0), w('2024', 10, 60, 1)])).toBeNull()
})

test('flattenBlocks merges syllable pieces back into the words of the line text', () => {
  const bbox = (x0: number, x1: number) => ({ x0, y0: 100, x1, y1: 140 })
  const blocks = [{ paragraphs: [{ lines: [{
    text: '알에서 나오려고\n',
    words: [
      { text: '알', bbox: bbox(100, 120) }, { text: '에', bbox: bbox(122, 140) }, { text: '서', bbox: bbox(142, 160) },
      { text: '나', bbox: bbox(200, 220) }, { text: '오', bbox: bbox(222, 240) }, { text: '려고', bbox: bbox(242, 280) },
    ],
  }] }] }]
  expect(flattenBlocks(blocks, 1000, 1000).map((w) => [w.text, w.x, w.w])).toEqual([
    ['알에서', 10, 6],
    ['나오려고', 20, 8],
  ])
})

test('flattenBlocks keeps pieces as they are when they do not match the line text', () => {
  const bbox = { x0: 0, y0: 0, x1: 10, y1: 10 }
  const blocks = [{ paragraphs: [{ lines: [{ text: '전혀 다름', words: [{ text: '알', bbox }, { text: '에', bbox }] }] }] }]
  expect(flattenBlocks(blocks, 100, 100).map((w) => w.text)).toEqual(['알', '에'])
})
