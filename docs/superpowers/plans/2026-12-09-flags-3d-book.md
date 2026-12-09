# 플래그 + 3D 책 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 책 페이지 사진에서 드래그한 영역마다 플래그(텍스트·페이지·세로 위치·반응 태그)를 만들어 CSS 3D 책에 꽂아 보여 주고, 반응 태그를 포스트잇에서 제거한다.

**Architecture:** 새 `flags` 테이블(Supabase, RLS). 사진은 브라우저 canvas에서만 다루고 Tesseract.js로 영역별 OCR 후 버린다. 순수 계산(`lib/flag.ts`, `lib/ocr-text.ts`)은 단위 테스트, 브라우저 OCR(`lib/ocr.ts`)과 화면은 브라우저 확인. 태그 제거는 마지막 별도 마이그레이션.

**Tech Stack:** Next.js 15 App Router, React 19, Supabase, Tailwind 4, Vitest, 새 의존성 `tesseract.js` 하나.

**Spec:** `docs/superpowers/specs/2026-12-09-flags-3d-book-design.md`

## Global Constraints

- 사진은 어디에도 업로드·저장하지 않는다. 네트워크로 나가는 것은 Tesseract 언어 데이터 *다운로드*뿐.
- OCR 언어: `kor+eng`.
- 플래그당 조작 = 드래그 + 태그 탭 0~1번. 태그 없이 저장 가능.
- 플래그 `page` 필수(>0), `y` 0–100, `text` 빈 문자열 허용, `tag`는 `lib/tags.ts` 키 또는 null. 플래그 개수 한도 없음.
- 플래그 색 = 태그 그룹 색(궁금/공감/반대·막힘), 태그 없음 = 회색.
- 3D 책은 CSS 3D transform. three.js 등 3D 라이브러리 금지.
- 플래그·요약/공개 페이지 연결 없음.
- 태그 제거(Task 6)는 플래그 기능(Task 1–5) 출시 후, 운영 `notes` 백업 후에만 운영에 적용.
- UI 문구는 한국어, 기존 컴포넌트 스타일(`chip`, 하단 시트) 따름.

## Review Focus

1. **페이지 번호를 못 읽은 사진** — 페이지 칸이 비고 [저장]이 비활성, 직접 입력하면 저장됨. (Task 4)
2. **아이폰 세로 사진의 EXIF 회전** — 화면과 OCR 모두 똑바로 선 사진 기준. `createImageBitmap(file, { imageOrientation: 'from-image' })`. (Task 3)
3. **드래그 대신 실수로 탭** — 너무 작은 영역(w < 3% 또는 h < 1.5%)은 플래그로 만들지 않음. (Task 2 테스트)
4. **전체 쪽수보다 큰 페이지 / 쪽수 미입력** — 깊이는 0–100%로 잘리고, 쪽수 없으면 최대 플래그 페이지 사용, 플래그도 없으면 1. (Task 2 테스트)
5. **1200만 화소 사진** — 긴 변 2000px로 줄인 뒤 처리해 폰 메모리 터지지 않음. (Task 3)

---

### Task 1: `flags` 테이블 + `books.page_count`

**Files:**
- Create: `supabase/migrations/0003_flags.sql`
- Modify: `lib/types.ts`, `tests/db/helpers.ts`
- Test: `tests/db/flags.test.ts`

**Interfaces:**
- Produces: 테이블 `public.flags(id uuid pk, book_id uuid fk books on delete cascade, user_id uuid default auth.uid(), page int not null check (page > 0), y real not null check (y between 0 and 100), text text not null default '', tag text null, created_at timestamptz default now())`, index on `book_id`; `books.page_count int null check (page_count > 0)`.
- Produces: `type Flag = { id; book_id; user_id; page: number; y: number; text: string; tag: string | null; created_at: string }`, `Book.page_count: number | null` in `lib/types.ts`.
- Produces: `addFlag(c, bookId, fields?)` in helpers (기본값 `{ page: 1, y: 50 }`).

- [ ] **Step 1: Write failing DB tests** in `tests/db/flags.test.ts`:
  - `user cannot read another user flags` — b의 `select` 결과 `[]`.
  - `user cannot add flag to another user book` — error not null.
  - `flag needs page > 0 and y in 0..100` — `{page: 0}`, `{y: 101}`, `{page: null}` 각각 error.
  - `empty text and null tag accepted` — `{page: 3, y: 10}` error null, `text === ''`.
  - `no flag limit` — 60행 배열 한 번에 insert, error null, count 60.
  - `flag insert sets books.last_noted_at` — insert 전 null, 후 not null.
  - `page_count must be positive` — `books.update({page_count: 0})` error, `{page_count: 320}` ok.
- [ ] **Step 2:** `npm run test:db -- flags` → FAIL (relation "flags" does not exist).
- [ ] **Step 3: Write `0003_flags.sql`** — 테이블·인덱스, RLS `own` 정책(notes 정책과 동일 형태: `user_id = auth.uid()` + 본인 책 exists), `flags_touch()` AFTER INSERT 트리거로 `books.last_noted_at = now()`. `books.page_count` 컬럼. 타입·헬퍼 추가.
- [ ] **Step 4:** 개발 DB에 적용(`npx supabase db push --remote "$SUPABASE_DB_URL"`) 후 `npm run test:db` → 전부 PASS.
- [ ] **Step 5: Commit** `feat: flags table and book page_count`

### Task 2: 플래그 순수 계산 `lib/flag.ts`

**Files:**
- Create: `lib/flag.ts`
- Test: `tests/unit/flag.test.ts`

**Interfaces:**
- Consumes: `TAG_GROUPS` from `lib/tags.ts`, `Flag` from Task 1.
- Produces:
  - `type FlagGroup = 'curious' | 'agree' | 'against' | 'none'`
  - `FLAG_COLORS: Record<FlagGroup, string>` = `{ curious: '#8AB6F0', agree: '#F7A8B8', against: '#F5BE7A', none: '#C4C4C4' }`
  - `tagGroup(tag: string | null): FlagGroup`
  - `bookTotal(pageCount: number | null, pages: number[]): number` — `pageCount ?? max(pages) ?? 1`
  - `flagDepth(page: number, total: number): number` — `page / total * 100`, 0–100으로 자름
  - `groupCounts(flags: Pick<Flag, 'tag'>[]): Record<FlagGroup, number>`
  - `type Region = { x: number; y: number; w: number; h: number }` (사진 대비 %)
  - `isTinyRegion(r: Region): boolean` — `r.w < 3 || r.h < 1.5`
  - `regionY(r: Region): number` — `r.y + r.h / 2`, 0–100으로 자름
  - `normalizeRegion(x1, y1, x2, y2): Region` — 어느 방향으로 끌어도 양수 w/h, 0–100 안

- [ ] **Step 1: Write failing tests**:
  - `tagGroup('why') === 'curious'`, `tagGroup('moved') === 'agree'`, `tagGroup('bored') === 'against'`, `tagGroup(null) === 'none'`, `tagGroup('unknown') === 'none'`.
  - `bookTotal(300, [10]) === 300`, `bookTotal(null, [12, 250, 40]) === 250`, `bookTotal(null, []) === 1`.
  - `flagDepth(150, 300) === 50`, `flagDepth(400, 300) === 100`, `flagDepth(0, 300) === 0`.
  - `groupCounts([{tag:'why'},{tag:'yes'},{tag:null},{tag:'like'}])` → `{curious:1, agree:2, against:0, none:1}`.
  - `isTinyRegion({x:0,y:0,w:2,h:10}) === true`, `({w:10,h:1})` true, `({w:10,h:5})` false.
  - `regionY({x:0,y:40,w:10,h:10}) === 45`.
  - `normalizeRegion(60, 50, 20, 30)` → `{x:20, y:30, w:40, h:20}`; `normalizeRegion(-5, 10, 110, 20)` → `{x:0, y:10, w:100, h:10}`.
- [ ] **Step 2:** `npm run test:unit -- flag` → FAIL (module not found).
- [ ] **Step 3: Implement** `lib/flag.ts` (그룹 찾기는 `TAG_GROUPS`에서 키 검색).
- [ ] **Step 4:** `npm run test:unit` → PASS.
- [ ] **Step 5: Commit** `feat: flag geometry and tag-group helpers`

### Task 3: OCR (`lib/ocr-text.ts` 순수 + `lib/ocr.ts` 브라우저)

**Files:**
- Create: `lib/ocr-text.ts`, `lib/ocr.ts`
- Modify: `package.json` (`npm i tesseract.js`)
- Test: `tests/unit/ocr-text.test.ts`

**Interfaces:**
- Consumes: `Region` from Task 2.
- Produces:
  - `cleanOcrText(raw: string): string` — 줄 끝 `-` + 줄바꿈은 이어 붙임, 나머지 줄바꿈·연속 공백은 공백 하나, 앞뒤 trim.
  - `parsePageNumber(raw: string): number | null` — 공백으로 떨어진 1~4자리 정수 중 첫 번째(1–9999), 없으면 null.
  - `loadPhoto(file: File, maxSide = 2000): Promise<HTMLCanvasElement>` — `createImageBitmap(file, { imageOrientation: 'from-image' })`, 긴 변 maxSide로 축소, bitmap `close()`.
  - `recognize(photo: HTMLCanvasElement, regions: Region[], onProgress?: (done: number, total: number) => void): Promise<{ texts: string[]; page: number | null }>` — worker 하나(`createWorker('kor+eng')`), 영역마다 잘라 인식 → `cleanOcrText`; 페이지는 위 8%·아래 8% 띠를 `tessedit_char_whitelist: '0123456789'`로 인식 → `parsePageNumber`(위 먼저); 끝나면 `worker.terminate()` (실패해도 finally).

- [ ] **Step 1: Write failing tests** for 순수 함수:
  - `cleanOcrText('밑줄 긋고\n싶은 문장')` → `'밑줄 긋고 싶은 문장'`
  - `cleanOcrText('inter-\nnational')` → `'international'`
  - `cleanOcrText('  a   b \n\n c ')` → `'a b c'`
  - `parsePageNumber('  127 ')` → `127`; `parsePageNumber('12 7')` → `12`; `parsePageNumber('')` → `null`; `parsePageNumber('0')` → `null`; `parsePageNumber('12345')` → `null`
- [ ] **Step 2:** `npm run test:unit -- ocr-text` → FAIL.
- [ ] **Step 3: Implement** `lib/ocr-text.ts`, 설치 후 `lib/ocr.ts` (`'use client'` 쪽에서만 import; 동적 `import('tesseract.js')`로 첫 촬영 때만 로드).
- [ ] **Step 4:** `npm run test:unit` → PASS; `npm run build` → 성공.
- [ ] **Step 5: Commit** `feat: on-device OCR helpers (tesseract.js)`

### Task 4: 촬영 → 드래그 → 확인 → 저장 (`FlagCapture`)

**Files:**
- Create: `app/books/[id]/FlagCapture.tsx`
- Modify: `app/books/[id]/BookView.tsx` (📷 버튼, flags 상태), `app/books/[id]/page.tsx` (flags `select('*').eq('book_id', id).order('page')` 로드, `initialFlags` 전달)

**Interfaces:**
- Consumes: `loadPhoto`, `recognize` (Task 3); `normalizeRegion`, `isTinyRegion`, `regionY`, `Region` (Task 2); `TAG_GROUPS`; `Flag`.
- Produces: `<FlagCapture bookId: string; lastPage: number | null; onClose(): void; onSaved(flags: Flag[]): void />` — 숨은 `<input type="file" accept="image/*" capture="environment">`를 열면서 시작.

화면 단계: `drag` → `reading`(진행 n/N) → `review` → 저장.
- drag: 사진 canvas 위 pointer 이벤트(`pointerdown/move/up`, `touch-action: none`)로 사각형. 놓을 때 `isTinyRegion`이면 버림. 놓은 영역 바로 아래 태그 칩 줄(`TAG_GROUPS` 전부 + 선택 해제), 칩 탭 = 그 영역 태그. 영역 탭 = 삭제 확인 없이 삭제. [완료]는 영역 1개 이상일 때만.
- review: 페이지 입력(OCR 값, 없으면 빈칸 + placeholder `p.${lastPage}`), 영역별 textarea(인식 텍스트) + 태그 표시. 페이지가 정수 > 0일 때만 [저장] 활성.
- 저장: `flags` 배열 한 번 insert(`.select()`), 성공 시 `onSaved`, canvas/bitmap 참조 해제.
- OCR 실패 시: "글자 인식에 실패했어요" + [다시 시도], 영역은 유지.

- [ ] **Step 1:** 구현.
- [ ] **Step 2: 브라우저 확인** — `preview_start bookoder`, 모바일 크기(`resize_window mobile`), 테스트 책에서 책 페이지 사진 업로드 → 3곳 드래그(1곳 태그 선택, 1곳 실수 탭으로 작은 영역) → 작은 영역 무시됨, [완료] → 텍스트·페이지 표시 → 페이지 지우면 [저장] 비활성 → 입력 후 저장 → `flags`에 2행.
- [ ] **Step 3: 이미지 미전송 확인** — `read_network_requests`에 사진 크기 요청/`image/*` 업로드 없음(언어 데이터 GET만).
- [ ] **Step 4:** `npm run lint && npm run build` → 성공.
- [ ] **Step 5: Commit** `feat: capture flags from a page photo`

### Task 5: 3D 책 + 플래그 시트 + 다시 읽기 목록

**Files:**
- Create: `app/books/[id]/Book3D.tsx`, `app/books/[id]/FlagSheet.tsx`
- Modify: `app/books/[id]/BookView.tsx` (보기 전환 `[포스트잇] / [3D 책]`)

**Interfaces:**
- Consumes: `bookTotal`, `flagDepth`, `tagGroup`, `FLAG_COLORS`, `groupCounts` (Task 2); `tagLabel`, `TAG_GROUPS`; `Flag`, `Book`.
- Produces:
  - `<Book3D book: Book; flags: Flag[]; onOpen(f: Flag): void; onPageCount(n: number): void />`
  - `<FlagSheet flag: Flag; onClose(); onSaved(f: Flag); onDeleted(id: string) />` — 페이지·태그 칩·textarea 수정 후 update, [삭제] `confirm` 후 delete.

Book3D:
- 상단 "플래그 N개" + 그룹별 개수(색 점).
- CSS 3D 책: 표지(`thumbnail_url`)·책배·위면, `perspective`, 살짝 비스듬한 고정 각도. 책배 위 플래그는 `left: flagDepth(page, total)%`(책배 가로 = 페이지 깊이), `top: y%`, 색 `FLAG_COLORS[tagGroup(tag)]`, 책배 밖으로 튀어나온 작은 띠, 각자 버튼(`aria-label="p.{page} 플래그"`).
- `page_count`가 null이면 "전체 쪽수를 알려 주세요" 숫자 입력 1줄 → `books.update({ page_count })` 후 `onPageCount`. 입력 전엔 `bookTotal(null, pages)`로 그림. 입력 후에도 책 헤더에서 쪽수 탭하면 수정 가능.
- 3D 아래: 페이지 순 목록(`p.{page} · {태그} · {text}`), 행 탭 = `onOpen`.
- 플래그 0개: 3D 책 + "📷로 표시한 곳을 찍어 보세요".

BookView: 보기 전환은 상단 칩 줄에. 3D 보기에선 + 버튼 대신 📷 버튼만, 포스트잇 보기에선 기존 + 와 📷 둘 다 *(📷은 어느 보기서나 열림)*.

- [ ] **Step 1:** 구현.
- [ ] **Step 2: 브라우저 확인** — 데스크톱·모바일 크기에서: Task 4 플래그들이 쪽수 대비 깊이·높이·그룹 색으로 보임; 쪽수 입력 → 위치 갱신; 쪽수보다 큰 페이지 플래그는 책 끝에 붙음; 플래그 탭 → 시트에서 텍스트 수정·태그 변경·삭제 반영; 목록 행 탭 동일. `screenshot`으로 결과 공유.
- [ ] **Step 3:** `npm run lint && npm run build && npm run test:unit` → 성공.
- [ ] **Step 4: Commit** `feat: 3D book view with flags`

### Task 6: 포스트잇에서 반응 태그 제거 (되돌릴 수 없음)

**Files:**
- Create: `supabase/migrations/0004_drop_note_tags.sql`
- Modify: `lib/note.ts`, `lib/types.ts`, `app/books/[id]/NoteSheet.tsx`, `NoteBoard.tsx`, `NoteList.tsx`, `reflect/ReflectForm.tsx`, `summary/SummaryComposer.tsx`, `app/s/[slug]/page.tsx`, `tests/unit/note.test.ts`, `tests/db/schema.test.ts`, `tests/db/helpers.ts`

**Interfaces:**
- Produces: `isNoteEmpty(n: { quote?: string | null; thought?: string | null }): boolean`; `Note`에 `tag` 없음.

- [ ] **Step 1: Update tests first**
  - `note.test.ts`: `isNoteEmpty({ quote: '  ', thought: '' })` true, `({ thought: '생각' })` false, tag 관련 단언 삭제.
  - `schema.test.ts`: `'tag-only note accepted'` → `'note without quote or thought rejected'`(`{ quote: null, thought: ' ' }` error); 51번째 테스트 등 `tag: 'why'` 행은 `quote: 'q'`로; 새 테스트 `'notes.tag column is gone'` — `insert({..., tag: 'why'})` error not null.
  - `helpers.ts`: `addNote` 기본 fields `{ quote: 'q' }`.
- [ ] **Step 2:** `npm run test:unit && npm run test:db` → 새 단언들 FAIL.
- [ ] **Step 3: Write `0004_drop_note_tags.sql`** (한 트랜잭션), 순서대로:
  1. `delete from notes where nullif(trim(quote),'') is null and nullif(trim(thought),'') is null` (= 태그만 있던 포스트잇)
  2. `update summary_pages set note_ids = array(select id from unnest(note_ids) id where exists (select 1 from notes n where n.id = id))`
  3. 기존 check 제약 drop(이름은 `\d notes`로 확인, 보통 `notes_check`) → `check (nullif(trim(quote),'') is not null or nullif(trim(thought),'') is not null)` 추가
  4. `create or replace function notes_touch()` — `new.tag` 비교 줄 제거
  5. `create or replace function get_public_summary` — `'tag', n.tag` 제거 (grant 유지 확인)
  6. `alter table notes drop column tag`
- [ ] **Step 4: Remove tag from UI** — 파일 목록대로 태그 선택·표시·필터 제거(`NoteList` 색 필터 유지), `lib/note.ts`, `lib/types.ts`. `grep -rn "\.tag\b\|tagLabel" app` 결과가 플래그 파일(`Book3D`, `FlagSheet`, `FlagCapture`)뿐이어야 함.
- [ ] **Step 5:** 개발 DB 적용 후 `npm run test:unit && npm run test:db && npm run lint && npm run build` → 전부 PASS.
- [ ] **Step 6: 브라우저 확인** — 포스트잇 작성 시트에 태그 없음, 문장·생각 둘 다 비면 저장 불가; 요약 페이지·공개 페이지 정상 표시.
- [ ] **Step 7: Commit** `feat!: remove reaction tags from notes (moved to flags)`
- [ ] **Step 8: 운영 적용 (오너가 직접, 플래그 출시 후)** — 먼저 백업:
  ```bash
  npx supabase db dump --db-url "<운영 Session pooler URL>" --data-only -s public -f notes-backup-$(date +%F).sql
  ```
  백업 파일 크기 0 아님 확인 → `npx supabase db push --remote "<운영 Session pooler URL>"`.
