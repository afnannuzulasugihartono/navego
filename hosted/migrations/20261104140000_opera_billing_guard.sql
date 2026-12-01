create unique index if not exists opera_invoices_provider_transaction_id_idx
  on public.opera_invoices (provider_transaction_id)
  where provider_transaction_id is not null;





create or replace function public.opera_vault_put(
  p_name text,
  p_secret text,
  p_description text default ''
)
returns void
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  v_id uuid;
begin
  if p_name is null or btrim(p_name) = '' or p_secret is null or p_secret = '' then
    raise exception 'a secret needs a name and a value';
  end if;
  select id into v_id from vault.decrypted_secrets where name = p_name limit 1;
  if v_id is null then
    perform vault.create_secret(p_secret, p_name, p_description);
  else
    perform vault.update_secret(v_id, p_secret, p_name, p_description);
  end if;
end $$;





revoke all on function public.opera_vault_put(text, text, text) from public, anon, authenticated;
grant execute on function public.opera_vault_put(text, text, text) to service_role;
