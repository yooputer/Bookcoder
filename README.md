# 북코더

읽은 책을 포스트잇으로 기록하고, 다 읽은 후 생각을 정리하고, 나만의 요약 페이지로 공유하는 웹앱(PWA).

- 설계: [docs/superpowers/specs/2026-12-01-bookoder-design.md](docs/superpowers/specs/2026-12-01-bookoder-design.md)
- 구현 계획: [docs/superpowers/plans/2026-12-01-bookoder-v1.md](docs/superpowers/plans/2026-12-01-bookoder-v1.md)

## 로컬 실행

1. `.env.local.example` 을 `.env.local` 로 복사하고 값 채우기
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase › Project Settings › API Keys
   - `KAKAO_REST_API_KEY` — Kakao Developers › 내 애플리케이션 › 앱 키 › **REST API 키** (JavaScript 키 아님)
   - `SUPABASE_SERVICE_ROLE_KEY` — DB 테스트 전용. 앱 코드에서 쓰지 않음
   - `SUPABASE_DB_URL` — Supabase › Connect › **Session pooler** 연결 문자열 (마이그레이션 적용용)
2. `npm install`
3. 스키마 적용: `npx supabase db push --remote "$SUPABASE_DB_URL"`
4. `npm run dev` → http://localhost:3000

## 테스트

```bash
npm test            # 전체
npm run test:unit   # 순수 함수 (DB 불필요)
npm run test:db     # 스키마·RLS·공개 함수 (.env.local 의 Supabase 프로젝트에 테스트 계정을 만듦 — 개발용 프로젝트에서만)
```

## 사용자 추가 (공개 가입 없음)

Supabase 대시보드 › Authentication › Users › **Add user** › Create new user — 이메일·초기 비밀번호 입력, **Auto Confirm User** 체크.
사용자는 로그인 후 `계정` 메뉴에서 비밀번호를 바꿀 수 있어요.

## 배포 (Vercel + Supabase)

1. 운영용 Supabase 프로젝트 생성 후 스키마 적용: `npx supabase db push --remote "<운영 Session pooler URL>"`
2. Supabase › Authentication › Sign In / Providers › **Allow new users to sign up 끄기**
3. Supabase › Authentication › URL Configuration
   - Site URL: `https://<vercel 도메인>`
   - Redirect URLs 에 `https://<vercel 도메인>/reset` 추가
4. Vercel 에 이 레포 연결, 환경변수 3개 설정: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `KAKAO_REST_API_KEY`
   (서비스 롤 키는 Vercel 에 넣지 않음)
5. Kakao Developers › 앱 › 플랫폼 › Web 에 Vercel 도메인 등록

## 운영 DB 업데이트 — 플래그 출시 (0003 + 0004 + 0005)

`db push` 는 대기 중인 마이그레이션을 **전부** 적용해요. `0004_drop_note_tags.sql` 은 태그만 있는 포스트잇을 지우고 `notes.tag` 를 없애며, **되돌릴 수 없어요.** 반드시 백업 먼저:

```bash
npx supabase db dump --db-url "<운영 Session pooler URL>" --data-only -s public -f notes-backup-$(date +%F).sql
```

`0005_capture_channel.sql` 은 "핸드폰으로 찍기"용 Realtime 비공개 채널 권한(정책 하나)만 추가해요.

백업 파일이 비어 있지 않은지 확인한 뒤 `npx supabase db push --remote "<운영 Session pooler URL>"`, 그다음 Vercel 배포.

## 폰 홈 화면에 추가

- iPhone Safari: 공유 › **홈 화면에 추가**
- Android Chrome: ⋮ › **홈 화면에 추가**

홈 화면 아이콘으로 열면 주소창 없이 열리고, 첫 화면은 지금 읽는 중인 책이에요.
