do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'opera_commands'
  ) then
    alter publication supabase_realtime add table public.opera_commands;
  end if;
end $$;

comment on table public.opera_commands is
  'Queued device work. In supabase_realtime so the bridge can push a command to the device socket the moment a row appears, instead of the device polling for it.';
