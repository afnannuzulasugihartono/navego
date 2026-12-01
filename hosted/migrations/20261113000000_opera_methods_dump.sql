insert into public.opera_methods (method, default_timeout_ms, enabled) values
  ('page.dump', 20000, true)
on conflict (method) do update set default_timeout_ms = excluded.default_timeout_ms, enabled = excluded.enabled;
