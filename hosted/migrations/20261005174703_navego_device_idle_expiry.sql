create or replace function public.opera_verify_device(p_device_name text, p_token_hash text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_device public.opera_devices%rowtype;
begin
  select * into v_device from public.opera_devices
    where device_name = trim(p_device_name)
      and token_hash = p_token_hash
      and status <> 'disabled'
      and last_seen_at > now() - interval '7 days';
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'deviceName', v_device.device_name, 'last_seen_at', v_device.last_seen_at);
end $function$;