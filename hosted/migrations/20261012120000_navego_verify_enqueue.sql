create or replace function public.opera_verify_enqueue(
  p_token_hash text,
  p_device_name text,
  p_method text,
  p_params jsonb default '{}'::jsonb,
  p_timeout_ms integer default null,
  p_request_id text default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_auth jsonb;
  v_seen timestamptz;
begin
  v_auth := public.opera_verify_device(p_device_name, p_token_hash);
  if coalesce((v_auth->>'ok')::boolean, false) = false then
    return jsonb_build_object('ok', false, 'error', 'Unauthorized device.');
  end if;

  v_seen := (v_auth->>'last_seen_at')::timestamptz;
  if v_seen is null or v_seen < now() - interval '90 seconds' then
    return jsonb_build_object('ok', false, 'error', 'Device is offline.', 'lastSeenAt', v_seen);
  end if;

  return public.opera_enqueue(p_method, p_params, p_timeout_ms, p_device_name, p_request_id);
end;
$$;

revoke all on function public.opera_verify_enqueue(text, text, text, jsonb, integer, text) from public, anon, authenticated;
grant execute on function public.opera_verify_enqueue(text, text, text, jsonb, integer, text) to service_role;

comment on function public.opera_verify_enqueue(text, text, text, jsonb, integer, text) is
  'Authenticated enqueue in one round trip: token check, 90-second freshness check, then opera_enqueue. Error shapes match what the gateway produced from the split calls.';
