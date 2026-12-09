-- Phone → PC photo relay (Realtime broadcast, private channel).
-- Topic is capture:<user id>:<session>; only that user may listen or send on it.
-- Messages are only forwarded, never stored.
create policy "capture own channel" on realtime.messages
  for all to authenticated
  using (
    extension = 'broadcast'
    and realtime.topic() like 'capture:' || auth.uid()::text || ':%'
  )
  with check (
    extension = 'broadcast'
    and realtime.topic() like 'capture:' || auth.uid()::text || ':%'
  );
