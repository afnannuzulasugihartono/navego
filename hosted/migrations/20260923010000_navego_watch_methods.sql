insert into public.opera_methods (method, default_timeout_ms, enabled, description) values
  ('watch.start', 15000, true, 'Arm a device-local watch rule (MCP start_watch).'),
  ('watch.stop', 5000, true, 'Disarm one watch rule (MCP stop_watch).'),
  ('watch.stop_all', 5000, true, 'Disarm every active watch rule (MCP stop_watch stopAll).')
on conflict (method) do update
  set enabled = excluded.enabled,
      default_timeout_ms = excluded.default_timeout_ms,
      description = excluded.description;
