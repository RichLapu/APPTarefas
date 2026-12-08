-- Segredos gerados dentro do banco: nunca aparecem em texto em lugar nenhum.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Segredo do cron -> Edge Function')
where not exists (select 1 from vault.secrets where name = 'cron_secret');
select vault.create_secret('https://app-tarefas-one.vercel.app', 'vapid_subject', 'Contato VAPID')
where not exists (select 1 from vault.secrets where name = 'vapid_subject');

-- A Edge Function gera o par VAPID na primeira execução e guarda aqui (uma vez só).
create or replace function public.store_vapid_keys(p_public text, p_private text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from vault.secrets where name = 'vapid_private_key') then
    return false;
  end if;
  perform vault.create_secret(p_public, 'vapid_public_key', 'Chave pública VAPID');
  perform vault.create_secret(p_private, 'vapid_private_key', 'Chave privada VAPID');
  return true;
end $$;
revoke execute on function public.store_vapid_keys(text, text) from public, anon, authenticated;
grant execute on function public.store_vapid_keys(text, text) to service_role;

-- O navegador precisa da chave pública para se inscrever.
create or replace function public.get_vapid_public_key()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key';
$$;
revoke execute on function public.get_vapid_public_key() from public, anon;
grant execute on function public.get_vapid_public_key() to authenticated;
