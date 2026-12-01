alter table opera_invoices add column if not exists provider_order_id text;

create unique index if not exists opera_invoices_provider_order_id_idx
  on opera_invoices (provider_order_id)
  where provider_order_id is not null;

comment on column opera_invoices.provider_order_id is
  'The id sent to the payment provider: legal characters, stable for an unchanged amount.';
