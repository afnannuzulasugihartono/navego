insert into public.opera_methods(method, default_timeout_ms, description) values
  ('page.stream', 30000, 'Trusted key/text event stream replayed back-to-back in one command.')
on conflict (method) do update set default_timeout_ms = excluded.default_timeout_ms,
  description = excluded.description;
