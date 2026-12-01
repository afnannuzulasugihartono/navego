drop trigger if exists opera_commands_signal on public.opera_commands;

drop function if exists public.opera_signal_device();

insert into supabase_migrations.schema_migrations(version, statements)
values ('20261012110000', ARRAY['drop insert broadcast trigger'])
on conflict (version) do nothing;
