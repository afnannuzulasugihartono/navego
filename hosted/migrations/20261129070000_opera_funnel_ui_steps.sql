-- decisions.json -> hosted-funnel-ui-steps-01





create or replace function public.opera_funnel_record(
  p_name text,
  p_path text default null,
  p_anon text default null,
  p_meta jsonb default '{}'::jsonb
)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_name text; v_path text; v_anon text;
begin
  v_name := lower(trim(coalesce(p_name, '')));
  if v_name not in (
    'page.view', 'install.view', 'install.click', 'plan.view', 'buy.click',
    'signin.start', 'signin.ok', 'pair.view', 'pair.start', 'pair.ok', 'pair.fail',
    'command.first', 'download.npm',
    'ui.click', 'ui.scroll', 'ui.dwell'
  ) then
    return;
  end if;
  v_path := left(nullif(trim(coalesce(p_path, '')), ''), 200);
  v_anon := left(nullif(trim(coalesce(p_anon, '')), ''), 64);
  if exists (
    select 1 from public.opera_funnel_events
    where name = v_name and anon_id is not distinct from v_anon and path is not distinct from v_path
      and created_at > now() - interval '5 seconds'
  ) then
    return;
  end if;
  insert into public.opera_funnel_events(name, path, anon_id, user_id, meta)
  values (v_name, v_path, v_anon, auth.uid(), coalesce(p_meta, '{}'::jsonb));
end;
$$;

revoke all on function public.opera_funnel_record(text, text, text, jsonb) from public;
grant execute on function public.opera_funnel_record(text, text, text, jsonb) to anon, authenticated;
