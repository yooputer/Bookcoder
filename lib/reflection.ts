export type ReflectionField = 'emotions' | 'impressive' | 'tell_others' | 'remember' | 'recommend' | 'recommend_to'

export const REFLECTION_FIELDS: ReflectionField[] = ['emotions', 'impressive', 'tell_others', 'remember', 'recommend', 'recommend_to']

export const REFLECTION_LABELS: Record<ReflectionField, string> = {
  emotions: '이 책을 읽고 느낀 감정',
  impressive: '인상 깊었던 부분',
  tell_others: '남에게 말하고 싶은 내용',
  remember: '오래 기억했으면 좋겠는 내용',
  recommend: '남에게 추천할 건가요?',
  recommend_to: '누구에게 추천하고 싶나요?',
}

export const TEXT_FIELDS = ['impressive', 'tell_others', 'remember'] as const
export type TextField = (typeof TEXT_FIELDS)[number]

type Answers = { emotions: string[]; recommend: boolean | null } & Partial<Record<TextField | 'recommend_to', string | null>>

export function isAnswered(r: Answers, key: 'emotions' | TextField | 'recommend'): boolean {
  if (key === 'emotions') return r.emotions.length > 0
  if (key === 'recommend') return r.recommend !== null
  return !!r[key]?.trim()
}
