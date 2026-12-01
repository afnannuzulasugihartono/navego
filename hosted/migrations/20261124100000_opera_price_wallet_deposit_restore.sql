insert into public.opera_price_list (kind, unit, amount_cents, currency, active)
values
  ('wallet.deposit', 'wallet top-up', 1000000, 'IDR', true)
on conflict (kind) do update set
  unit = excluded.unit,
  amount_cents = excluded.amount_cents,
  currency = excluded.currency,
  active = excluded.active;
