-- 북코더 v1 schema

create extension if not exists pgcrypto with schema extensions;

-- user_settings: per-user note color palette
create table public.user_settings (
  user_id uuid primary key references auth.users on delete cascade,
  palette text[] not null default array['#F7A8B8', '#A8D8EA', '#FCE38A'],
  default_color text not null default '#F7A8B8',
  check (cardinality(palette) between 1 and 8),
  check (default_color = any(palette))
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- books
create table public.books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (trim(title) <> ''),
  authors text[] not null default '{}',
  publisher text,
  isbn text,
  thumbnail_url text,
  status text not null default 'reading' check (status in ('reading', 'finished')),
  last_noted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.books (user_id);

-- notes (post-its)
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  color text not null,
  tag text,
  page int check (page > 0),
  quote text,
  thought text,
  x real not null default 0,
  y real not null default 0,
  w real not null default 9,
  h real not null default 18,
  rotation real not null default 0,
  z int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (tag is not null or nullif(trim(quote), '') is not null or nullif(trim(thought), '') is not null)
);
create index on public.notes (book_id);

create function public.notes_limit() returns trigger
language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.book_id::text));
  if (select count(*) from public.notes where book_id = new.book_id) >= 50 then
    raise exception 'NOTE_LIMIT';
  end if;
  return new;
end $$;

create trigger notes_limit before insert on public.notes
  for each row execute function public.notes_limit();

create function public.notes_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  update public.books set last_noted_at = now() where id = new.book_id;
  return new;
end $$;

create trigger notes_touch before insert or update on public.notes
  for each row execute function public.notes_touch();

-- reflections (post-reading wrap-up answers)
create table public.reflections (
  book_id uuid primary key references public.books on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  emotions text[] not null default '{}',
  impressive text,
  tell_others text,
  remember text,
  recommend boolean,
  recommend_to text,
  updated_at timestamptz not null default now()
);

-- summary_pages (shareable)
create table public.summary_pages (
  book_id uuid primary key references public.books on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  slug text not null unique default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_'),
  is_public boolean not null default false,
  note_ids uuid[] not null default '{}',
  reflection_fields text[] not null default '{}'
    check (reflection_fields <@ array['emotions', 'impressive', 'tell_others', 'remember', 'recommend', 'recommend_to'])
);

-- RLS: owner-only everywhere, no anon policies
alter table public.user_settings enable row level security;
alter table public.books enable row level security;
alter table public.notes enable row level security;
alter table public.reflections enable row level security;
alter table public.summary_pages enable row level security;

create policy own on public.user_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy own on public.books for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy own on public.notes for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()));

create policy own on public.reflections for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()));

create policy own on public.summary_pages for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()));

-- Public summary: the only way anon reads anything. Returns only picked items.
create function public.get_public_summary(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'book', jsonb_build_object('title', b.title, 'authors', b.authors, 'thumbnail_url', b.thumbnail_url),
    'notes', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', n.id, 'color', n.color, 'tag', n.tag, 'page', n.page,
                           'quote', n.quote, 'thought', n.thought)
        order by array_position(s.note_ids, n.id))
      from notes n
      where n.id = any(s.note_ids) and n.book_id = s.book_id and n.user_id = s.user_id
    ), '[]'::jsonb),
    'reflection', coalesce((
      select jsonb_object_agg(k, to_jsonb(r) -> k)
      from reflections r, unnest(s.reflection_fields) k
      where r.book_id = s.book_id and r.user_id = s.user_id
    ), '{}'::jsonb)
  )
  from summary_pages s
  join books b on b.id = s.book_id and b.user_id = s.user_id
  where s.slug = p_slug and s.is_public
$$;

revoke all on function public.get_public_summary(text) from public;
grant execute on function public.get_public_summary(text) to anon, authenticated;
