create table if not exists public.opera_provider_pins (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  device_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

comment on table public.opera_provider_pins is 'Per (account, provider) pin naming the browser this provider drives. Read at device resolution time; written by the switch_device MCP tool. Never exposed to or readable by any role other than the service role.';

alter table public.opera_provider_pins enable row level security;





create index if not exists opera_provider_pins_user_idx on public.opera_provider_pins (user_id);
