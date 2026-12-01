create unique index if not exists opera_listen_sessions_device_live_uniq
  on public.opera_listen_sessions(device_id) where status = 'live';
