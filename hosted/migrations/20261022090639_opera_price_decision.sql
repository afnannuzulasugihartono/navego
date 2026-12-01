insert into opera_price_list (kind, unit, amount_cents, currency, active)
values
  ('plan.pilot', 'firm-month, up to 15 client-months', 9900000, 'IDR', true),
  ('plan.firm', 'firm-month, up to 50 client-months', 24900000, 'IDR', true)
on conflict (kind) do update set
  unit = excluded.unit,
  amount_cents = excluded.amount_cents,
  currency = excluded.currency,
  active = excluded.active;

update opera_price_list
set unit = 'delivered client-month above the plan', amount_cents = 1000000
where kind = 'statement.client_month';
