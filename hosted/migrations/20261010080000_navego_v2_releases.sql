create table if not exists public.opera_v2_releases (
  version text primary key,
  extension_id text not null,
  crx_base64 text not null,
  sha256 text not null,
  size_bytes integer not null,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  notes text not null default ''
);

create unique index if not exists opera_v2_releases_one_active_idx
  on public.opera_v2_releases ((active)) where active = true;

alter table public.opera_v2_releases enable row level security;
revoke all on public.opera_v2_releases from public, anon, authenticated;

grant select on public.opera_v2_releases to service_role;