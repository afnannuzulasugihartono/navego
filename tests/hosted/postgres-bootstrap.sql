create table if not exists public.loa_v3_config (
  key text primary key,
  value text not null default ''
);





create table if not exists auth.users (
  id uuid primary key
);

create table if not exists auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  oauth_client_id uuid,
  not_after timestamptz
);

create table if not exists auth.refresh_tokens (
  session_id uuid,
  revoked boolean not null default false
);

create table if not exists auth.oauth_clients (
  id uuid primary key default gen_random_uuid(),
  client_name text
);

create table if not exists auth.oauth_consents (
  user_id uuid,
  client_id uuid,
  scopes text,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);



create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[]
);
grant usage on schema supabase_migrations to postgres;
grant select, insert, update, delete on supabase_migrations.schema_migrations to postgres;




create or replace function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

grant usage on schema auth to postgres;
grant select, insert, update, delete on all tables in schema auth to postgres with grant option;
grant execute on function auth.uid() to postgres;
