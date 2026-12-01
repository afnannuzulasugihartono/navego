insert into public.opera_methods (method, default_timeout_ms, enabled) values
  ('page.record_start', 10000, true),
  ('page.record_stop', 30000, true),
  ('page.scan', 55000, true)
on conflict (method) do update set default_timeout_ms = excluded.default_timeout_ms, enabled = excluded.enabled;
