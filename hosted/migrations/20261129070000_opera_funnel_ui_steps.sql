-- The site already posts ui.click, ui.scroll and ui.dwell from the hero and the page root, but the write RPC drops them before insert.
-- decisions.json -> hosted-funnel-ui-steps-01

-- The three step names are already declared in site/app/lib/funnel.ts and already sent with label, depth and seconds in meta.
-- Only the closed name list in this function is missing them, so this migration replaces that function and changes nothing else: the table, its indexes and RLS, the summary reader and every grant keep the shape they have.
-- The three names join the same dedupe, clipping, auth.uid() stamp and privacy rules as the fourteen already there; a made-up name is still refused.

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
