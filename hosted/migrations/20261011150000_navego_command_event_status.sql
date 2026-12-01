create or replace function public.opera_command_events_wait(
  p_command_id uuid,
  p_after_id bigint default 0,
  p_timeout_ms integer default 20000
) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare
  v_deadline timestamptz;
  v_after bigint;
  v_rows jsonb;
  v_status text;
begin
  v_after := greatest(coalesce(p_after_id, 0), 0);
  v_deadline := clock_timestamp() + make_interval(secs => least(greatest(coalesce(p_timeout_ms, 20000), 100), 30000) / 1000.0);
  loop
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.id), '[]'::jsonb)
      into v_rows
      from (
        select id, command_id, kind, envelope, created_at
        from public.opera_command_events
        where command_id = p_command_id
          and id > v_after
        order by id
        limit 200
      ) t;

    select status into v_status from public.opera_commands where id = p_command_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'Command not found.', 'events', '[]'::jsonb, 'cursor', v_after, 'count', 0);
    end if;

    if jsonb_array_length(v_rows) > 0 then
      return jsonb_build_object(
        'ok', true,
        'events', v_rows,
        'cursor', (select max((e->>'id')::bigint) from jsonb_array_elements(v_rows) e),
        'count', jsonb_array_length(v_rows),
        'status', v_status
      );
    end if;

    if v_status in ('completed','failed','expired','cancelled') then
      return jsonb_build_object('ok', true, 'events', '[]'::jsonb, 'cursor', v_after, 'count', 0, 'status', v_status);
    end if;

    if clock_timestamp() >= v_deadline then
      return jsonb_build_object('ok', true, 'events', '[]'::jsonb, 'cursor', v_after, 'count', 0, 'status', v_status);
    end if;
    perform pg_sleep(0.005);
  end loop;
end $$;

revoke all on function public.opera_command_events_wait(uuid,bigint,integer) from public, anon, authenticated;
grant execute on function public.opera_command_events_wait(uuid,bigint,integer) to service_role;