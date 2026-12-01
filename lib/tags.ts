// Reaction tags. Stored in DB by key; labels live only here.
// Draft wording (owner to confirm before launch) — deliberately not the reference product's copy.
export type Tag = { key: string; label: string }
export type TagGroup = { key: string; label: string; tags: Tag[] }

export const TAG_GROUPS: TagGroup[] = [
  {
    key: 'curious',
    label: '궁금',
    tags: [
      { key: 'why', label: '왜지?' },
      { key: 'how', label: '어떻게?' },
      { key: 'lost', label: '이해 안 감' },
    ],
  },
  {
    key: 'agree',
    label: '공감',
    tags: [
      { key: 'yes', label: '맞아' },
      { key: 'fun', label: '웃김' },
      { key: 'moved', label: '뭉클' },
      { key: 'like', label: '밑줄 긋고 싶다' },
    ],
  },
  {
    key: 'against',
    label: '반대·막힘',
    tags: [
      { key: 'doubt', label: '글쎄' },
      { key: 'disagree', label: '동의 안 함' },
      { key: 'bored', label: '지루함' },
    ],
  },
]

export const ALL_TAGS: Tag[] = TAG_GROUPS.flatMap((g) => g.tags)

const LABELS: Record<string, string> = Object.fromEntries(ALL_TAGS.map((t) => [t.key, t.label]))

export function tagLabel(key: string): string {
  return LABELS[key] ?? key
}
