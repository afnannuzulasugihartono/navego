create or replace function public.opera_run_fast(p_method text, p_params jsonb, p_timeout_ms integer, p_device_name text, p_request_id text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare v_device public.opera_devices%rowtype; v_enqueue jsonb; v_command_id uuid; v_timeout integer;
begin
  select * into v_device from public.opera_devices where device_name=trim(p_device_name) and status<>'disabled'; if not found then return jsonb_build_object('ok',false,'error','Device is not paired.'); end if;
  if v_device.last_seen_at is null or v_device.last_seen_at<now()-interval '90 seconds' then return jsonb_build_object('ok',false,'error','Device is offline.','lastSeenAt',v_device.last_seen_at); end if;
  v_enqueue:=public.opera_enqueue(p_method,p_params,p_timeout_ms,p_device_name,p_request_id); if coalesce((v_enqueue->>'ok')::boolean,false)=false then return v_enqueue; end if;
  v_command_id:=(v_enqueue->>'commandId')::uuid; v_timeout:=least(greatest(coalesce(p_timeout_ms,45000),500),55000); return public.opera_await_adaptive(v_command_id,v_timeout);
end $$;

revoke all on function public.opera_run_fast(text,jsonb,integer,text,text) from public,anon,authenticated;
grant execute on function public.opera_run_fast(text,jsonb,integer,text,text) to service_role;