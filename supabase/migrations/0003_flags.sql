-- Flags: spots marked on a page photo (photo itself is never stored).
alter table public.books add column page_count int check (page_count > 0);

create table public.flags (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  page int not null check (page > 0),
  y real not null check (y between 0 and 100),
  text text not null default '',
  tag text,
  created_at timestamptz not null default now()
);
create index on public.flags (book_id);

alter table public.flags enable row level security;

create policy own on public.flags for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.books b where b.id = book_id and b.user_id = auth.uid()));

-- Marking a flag counts as writing in the book.
create function public.flags_touch() returns trigger
language plpgsql as $$
begin
  update public.books set last_noted_at = now() where id = new.book_id;
  return new;
end $$;

create trigger flags_touch after insert on public.flags
  for each row execute function public.flags_touch();
