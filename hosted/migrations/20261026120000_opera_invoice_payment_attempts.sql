alter table opera_invoices add column if not exists provider_order_ids text[] not null default '{}'::text[];
alter table opera_invoices add column if not exists pay_url_expires_at timestamptz;
alter table opera_invoices add column if not exists paid_method text;
alter table opera_invoices add column if not exists provider_transaction_id text;





update public.opera_invoices
set provider_order_ids = array[provider_order_id]
where provider_order_id is not null and cardinality(provider_order_ids) = 0;





create index if not exists opera_invoices_provider_order_ids_idx
  on opera_invoices using gin (provider_order_ids);

comment on column opera_invoices.provider_order_ids is
  'Every provider order id this invoice opened, oldest first. A notification for any attempt finds its invoice here.';
comment on column opera_invoices.pay_url_expires_at is
  'When the provider said the current payment link stops working; null when no link was opened or nobody knows.';
comment on column opera_invoices.paid_method is
  'The provider''s payment_type for the settlement, so an operator can see how the money arrived.';
comment on column opera_invoices.provider_transaction_id is
  'The provider''s transaction_id for the settlement, the id its support desk asks for.';
