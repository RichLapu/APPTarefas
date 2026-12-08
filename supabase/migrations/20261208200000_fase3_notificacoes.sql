-- =====================================================================
-- Fase 3: Web Push. Inscrições por aparelho, configuração lida do Vault,
-- lembrete diário e cron que chama a Edge Function de envio.
-- As chaves (VAPID e cron_secret) são gravadas no Vault à parte, nunca aqui.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon;
revoke update on public.push_subscriptions from authenticated;
create policy "ver os próprios aparelhos" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "inscrever o próprio aparelho" on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remover o próprio aparelho" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Troca de dono de um aparelho (ex.: outra pessoa entrou no mesmo celular).
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Não autenticado'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end $$;
revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Configuração de envio (só a Edge Function, com a service role, pode ler).
create or replace function public.get_push_config()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_object_agg(name, decrypted_secret)
  from vault.decrypted_secrets
  where name in ('vapid_public_key', 'vapid_private_key', 'vapid_subject', 'cron_secret');
$$;
revoke execute on function public.get_push_config() from public, anon, authenticated;
grant execute on function public.get_push_config() to service_role;

-- Lembrete das 8h: tarefas de hoje e atrasadas de cada pessoa (uma vez por dia).
create or replace function private.queue_daily_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  r record;
  n integer := 0;
begin
  for r in
    select t.assigned_to as uid,
           count(*) filter (where t.due_date = v_hoje) as hoje,
           count(*) filter (where t.due_date < v_hoje) as atrasadas,
           string_agg(t.title, ', ' order by t.due_time nulls last) filter (where t.due_date = v_hoje) as titulos
    from public.tasks t
    where t.status = 'pending' and t.due_date <= v_hoje and t.due_date >= v_hoje - 14
    group by t.assigned_to
  loop
    if exists (select 1 from public.notifications
               where user_id = r.uid and type = 'daily_reminder'
                 and (created_at at time zone 'America/Sao_Paulo')::date = v_hoje) then
      continue;
    end if;
    perform private.notify(r.uid, 'daily_reminder',
      case when r.hoje > 0 then 'Bom dia! ' || r.hoje || case when r.hoje = 1 then ' tarefa para hoje' else ' tarefas para hoje' end
           else 'Tarefas atrasadas' end,
      concat_ws(' · ',
        nullif(left(coalesce(r.titulos, ''), 120), ''),
        case when r.atrasadas > 0 then r.atrasadas || ' atrasada' || case when r.atrasadas > 1 then 's' else '' end end),
      jsonb_build_object('url', '/'));
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.queue_daily_reminders() from public, anon, authenticated;

-- Chama a Edge Function que envia o que estiver pendente.
create or replace function private.dispatch_push()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.notifications
                 where pushed_at is null and created_at > now() - interval '1 day') then
    return; -- nada novo: nem chama a função
  end if;
  perform net.http_post(
    url := 'https://zwmhieohbrxdbyhqhhpe.supabase.co/functions/v1/enviar-notificacoes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
end $$;
revoke all on function private.dispatch_push() from public, anon, authenticated;

select cron.schedule('enviar-notificacoes', '* * * * *', 'select private.dispatch_push()');
select cron.schedule('lembrete-diario', '0 11 * * *', 'select private.queue_daily_reminders()'); -- 08:00 em Brasília
select cron.schedule('limpar-notificacoes', '30 6 * * *',
  $$delete from public.notifications where created_at < now() - interval '60 days'$$);
