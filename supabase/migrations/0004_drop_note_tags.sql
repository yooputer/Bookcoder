-- Reaction tags moved from notes (post-its) to flags. Owner decision: delete note tags outright.
-- IRREVERSIBLE: back up public.notes before applying to production.

-- 1. Post-its that only had a tag would be empty without it.
delete from public.notes
where nullif(trim(quote), '') is null and nullif(trim(thought), '') is null;

-- 2. Drop deleted ids from summary pages.
update public.summary_pages s
set note_ids = array(
  select id from unnest(s.note_ids) with ordinality as t(id, ord)
  where exists (select 1 from public.notes n where n.id = t.id)
  order by ord
);

-- 3. Non-empty rule no longer counts the tag.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.notes'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%tag%'
  loop
    execute format('alter table public.notes drop constraint %I', c);
  end loop;
end $$;

alter table public.notes add constraint notes_not_empty
  check (nullif(trim(quote), '') is not null or nullif(trim(thought), '') is not null);

-- 4. Functions that referenced notes.tag.
create or replace function public.notes_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT'
     or new.quote is distinct from old.quote
     or new.thought is distinct from old.thought
     or new.page is distinct from old.page
     or new.color is distinct from old.color then
    update public.books set last_noted_at = now() where id = new.book_id;
  end if;
  return new;
end $$;

create or replace function public.get_public_summary(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'book', jsonb_build_object('title', b.title, 'authors', b.authors, 'thumbnail_url', b.thumbnail_url),
    'notes', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', n.id, 'color', n.color, 'page', n.page,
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

-- 5. Finally drop the column.
alter table public.notes drop column tag;
