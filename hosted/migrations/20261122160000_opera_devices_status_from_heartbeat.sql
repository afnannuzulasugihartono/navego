create or replace function public.opera_my_devices()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'Not signed in.'); end if;
  return jsonb_build_object('ok', true, 'devices', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', d.id, 'name', d.device_name,
      'status', case
        when d.status = 'disabled' then 'disabled'
        when d.last_seen_at is null then 'offline'
        when d.last_seen_at > now() - interval '90 seconds' then 'online'
        else 'offline'
      end,
      'browserName', d.browser_name,
      'extensionVersion', d.extension_version, 'lastSeenAt', d.last_seen_at,
      'totalCommands', (select count(*) from public.opera_commands where device_id = d.id),
      'completedCommands', (select count(*) from public.opera_commands where device_id = d.id and status = 'completed'),
      'commands', coalesce((
        select jsonb_agg(jsonb_build_object(
          'method', c.method, 'status', c.status, 'provider', c.provider,
          'createdAt', c.created_at, 'completedAt', c.completed_at
        ) order by c.created_at desc)
        from (select * from public.opera_commands where device_id = d.id order by created_at desc limit 10) c
      ), '[]'::jsonb)
    ) order by d.created_at)
    from public.opera_devices d where d.user_id = v_uid and d.status <> 'revoked'
  ), '[]'::jsonb));
end $$;

revoke all on function public.opera_my_devices() from public;
grant execute on function public.opera_my_devices() to authenticated, service_role;
