create table if not exists opera_price_list (
  id uuid primary key default gen_random_uuid(),
  kind text not null unique,
  unit text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  currency text not null default 'IDR',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table opera_price_list is 'What each kind of delivery is worth. The kind is what the manifest names.';

create table if not exists opera_invoices (
  id uuid primary key default gen_random_uuid(),
  customer_id text not null,
  period text not null,
  status text not null default 'open' check (status in ('open', 'paid', 'void')),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  currency text not null default 'IDR',
  lines jsonb not null default '[]'::jsonb,
  provider text,
  provider_ref text,
  pay_url text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (customer_id, period)
);

comment on table opera_invoices is 'One invoice per customer per month. The lines are the deliveries it charges for.';

create index if not exists opera_invoices_open_idx on opera_invoices (customer_id, period) where status = 'open';





revoke all on table opera_price_list from anon, authenticated;
revoke all on table opera_invoices from anon, authenticated;
grant select, insert, update on opera_price_list to service_role;
grant select, insert, update on opera_invoices to service_role;





insert into opera_price_list (kind, unit, amount_cents, currency, active)
values ('statement.client_month', 'delivered client-month', 500000, 'IDR', true)
on conflict (kind) do update set
  unit = excluded.unit,
  amount_cents = excluded.amount_cents,
  currency = excluded.currency,
  active = excluded.active;
