-- Only writing in a book counts as "last noted": moving/resizing/stacking notes on the board does not.
create or replace function public.notes_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT'
     or new.tag is distinct from old.tag
     or new.quote is distinct from old.quote
     or new.thought is distinct from old.thought
     or new.page is distinct from old.page
     or new.color is distinct from old.color then
    update public.books set last_noted_at = now() where id = new.book_id;
  end if;
  return new;
end $$;
