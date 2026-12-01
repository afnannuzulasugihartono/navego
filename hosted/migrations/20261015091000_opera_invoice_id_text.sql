alter table opera_invoices alter column id drop default;
alter table opera_invoices alter column id type text using id::text;
