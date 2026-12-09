// Row types — field names match supabase/migrations/0001_init.sql.

export type BookStatus = 'reading' | 'finished'

export type Book = {
  id: string
  user_id: string
  title: string
  authors: string[]
  publisher: string | null
  isbn: string | null
  thumbnail_url: string | null
  status: BookStatus
  last_noted_at: string | null
  page_count: number | null
  created_at: string
}

export type Note = {
  id: string
  book_id: string
  user_id: string
  color: string
  tag: string | null
  page: number | null
  quote: string | null
  thought: string | null
  x: number
  y: number
  w: number
  h: number
  rotation: number
  z: number
  created_at: string
  updated_at: string
}

export type Flag = {
  id: string
  book_id: string
  user_id: string
  page: number
  y: number
  text: string
  tag: string | null
  created_at: string
}

export type Reflection = {
  book_id: string
  user_id: string
  emotions: string[]
  impressive: string | null
  tell_others: string | null
  remember: string | null
  recommend: boolean | null
  recommend_to: string | null
  updated_at: string
}

export type SummaryPage = {
  book_id: string
  user_id: string
  slug: string
  is_public: boolean
  note_ids: string[]
  reflection_fields: string[]
}

export type UserSettings = {
  user_id: string
  palette: string[]
  default_color: string
}
