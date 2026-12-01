create or replace function public.opera_signal_device()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_device_name text;
  v_request_id bigint;
begin
  select d.device_name into v_device_name
  from public.opera_devices d
  where d.id = NEW.device_id;

  if v_device_name is null or v_device_name !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$' then
    return NEW;
  end if;

  begin
    select net.http_post(
      url := 'https://nenmkmtvjremqphfqnfw.supabase.co/realtime/v1/api/broadcast/opera-commands-' || v_device_name || '/events/new-command',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', 'sb_publishable_jAbS_QIQsmXQA-Rj8RWPcg_JVeBedJ6'
      ),
      body := jsonb_build_object('commandId', NEW.id)
    ) into v_request_id;
  exception when others then
    return NEW;
  end;

  return NEW;
end;
$$;

drop trigger if exists opera_commands_signal on public.opera_commands;

create trigger opera_commands_signal
  after insert on public.opera_commands
  for each row
  execute function public.opera_signal_device();

comment on function public.opera_signal_device() is
  'Best-effort broadcast on command insert so the bridge learns in milliseconds. Failures return NEW: postgres_changes is the backup.';
