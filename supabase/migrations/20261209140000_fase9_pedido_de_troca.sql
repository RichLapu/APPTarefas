-- Fase 9: pedido de troca — "pode fazer essa por mim?".
-- Quem é responsável por uma tarefa pendente pede para outra pessoa do lar;
-- se ela aceitar, a tarefa passa para ela (com os pontos).

create table public.task_swap_requests (
  id            uuid primary key default gen_random_uuid(),
  task_id       uuid not null references public.tasks(id) on delete cascade,
  requester_id  uuid not null references public.profiles(id) on delete cascade,
  target_id     uuid not null references public.profiles(id) on delete cascade,
  message       text check (char_length(message) <= 140),
  status        text not null default 'pending'
                check (status in ('pending','accepted','declined','cancelled')),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  check (requester_id <> target_id)
);
create unique index task_swap_one_pending on public.task_swap_requests(task_id) where status = 'pending';
create index task_swap_target_idx on public.task_swap_requests(target_id) where status = 'pending';
create index task_swap_requester_idx on public.task_swap_requests(requester_id);

alter table public.task_swap_requests enable row level security;
revoke all on public.task_swap_requests from anon;
revoke insert, update, delete on public.task_swap_requests from authenticated;
create policy "ver os próprios pedidos de troca" on public.task_swap_requests
  for select to authenticated
  using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));

-- O tasks_guard passa a aceitar a troca de responsável feita pela RPC de troca.
create or replace function private.tasks_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.completed_at := null;
    new.completed_by := null;
    -- só a geração automática liga a tarefa a uma regra recorrente
    if coalesce(current_setting('app.recurring_sync', true), '') <> 'on' then
      new.recurring_id := null;
    end if;
    return new;
  end if;

  if new.created_by <> old.created_by then
    raise exception 'Não é permitido alterar quem criou a tarefa';
  end if;

  if v_uid is not null and v_uid <> old.created_by
     and coalesce(current_setting('app.task_swap', true), '') <> 'on' and (
       new.title is distinct from old.title or
       new.description is distinct from old.description or
       new.category is distinct from old.category or
       new.points is distinct from old.points or
       new.due_date is distinct from old.due_date or
       new.due_time is distinct from old.due_time or
       new.assigned_to is distinct from old.assigned_to) then
    raise exception 'Só quem criou a tarefa pode editá-la';
  end if;

  if new.status = 'done' and old.status <> 'done' then
    new.completed_at := now();
    new.completed_by := v_uid;
  elsif new.status <> 'done' and old.status = 'done' then
    new.completed_at := null;
    new.completed_by := null;
  elsif new.status = 'done' then
    new.completed_at := old.completed_at;
    if new.completed_by is not null then
      new.completed_by := old.completed_by;
    end if;
    new.points := old.points;
    new.assigned_to := old.assigned_to;
  end if;

  new.updated_at := now();
  return new;
end $$;

-- Mudou o responsável (troca ou edição) ou a tarefa foi concluída/apagada:
-- pedidos pendentes daquela tarefa perdem o sentido.
create or replace function private.tasks_cancel_swaps()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is distinct from old.assigned_to or new.status <> 'pending' then
    update public.task_swap_requests
       set status = 'cancelled', responded_at = now()
     where task_id = new.id and status = 'pending';
  end if;
  return null;
end $$;

create trigger tasks_cancel_swaps after update on public.tasks
  for each row execute function private.tasks_cancel_swaps();

create or replace function public.request_task_swap(p_task uuid, p_target uuid, p_message text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  t public.tasks;
  v_id uuid;
begin
  if v_me is null then raise exception 'Não autenticado'; end if;
  select * into t from public.tasks where id = p_task for update;
  if t.id is null or t.assigned_to <> v_me then raise exception 'Só quem vai fazer a tarefa pode pedir troca'; end if;
  if t.status <> 'pending' then raise exception 'Essa tarefa não está mais pendente'; end if;
  if p_target = v_me or not private.same_household(p_target) then
    raise exception 'Escolha outra pessoa do seu lar';
  end if;
  if exists (select 1 from public.task_swap_requests where task_id = p_task and status = 'pending') then
    raise exception 'Já existe um pedido de troca para essa tarefa';
  end if;
  if (select count(*) from public.task_swap_requests
       where requester_id = v_me and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Muitos pedidos em pouco tempo. Tente mais tarde.';
  end if;

  insert into public.task_swap_requests (task_id, requester_id, target_id, message)
  values (p_task, v_me, p_target, nullif(left(trim(coalesce(p_message, '')), 140), ''))
  returning id into v_id;

  perform private.notify(p_target, 'swap_request', 'Pode fazer essa por mim?',
    private.display_name(v_me) || ' pediu para você fazer "' || t.title || '" ('
      || to_char(t.due_date, 'DD/MM') || ').'
      || coalesce(' “' || nullif(left(trim(coalesce(p_message, '')), 140), '') || '”', ''),
    jsonb_build_object('task_id', p_task, 'swap_id', v_id));
  return v_id;
end $$;

create or replace function public.respond_task_swap(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  s public.task_swap_requests;
  t public.tasks;
begin
  select * into s from public.task_swap_requests where id = p_id for update;
  if s.id is null or s.target_id <> v_me then raise exception 'Pedido não encontrado'; end if;
  if s.status <> 'pending' then raise exception 'Esse pedido já foi respondido ou cancelado'; end if;

  select * into t from public.tasks where id = s.task_id for update;

  if not p_accept then
    update public.task_swap_requests set status = 'declined', responded_at = now() where id = s.id;
    perform private.notify(s.requester_id, 'swap_declined', 'Troca recusada',
      private.display_name(v_me) || ' não pode fazer "' || t.title || '".',
      jsonb_build_object('task_id', t.id));
    return;
  end if;

  if t.status <> 'pending' or t.assigned_to <> s.requester_id then
    update public.task_swap_requests set status = 'cancelled', responded_at = now() where id = s.id;
    raise exception 'A tarefa mudou e o pedido não vale mais';
  end if;
  if not private.same_household(s.requester_id) then
    raise exception 'Vocês não estão mais no mesmo lar';
  end if;

  update public.task_swap_requests set status = 'accepted', responded_at = now() where id = s.id;

  perform set_config('app.task_swap', 'on', true);
  update public.tasks set assigned_to = v_me where id = t.id;
  perform set_config('app.task_swap', '', true);

  perform private.notify(s.requester_id, 'swap_accepted', 'Troca aceita 🙌',
    private.display_name(v_me) || ' vai fazer "' || t.title || '" por você.',
    jsonb_build_object('task_id', t.id));
  if t.created_by not in (v_me, s.requester_id) then
    perform private.notify(t.created_by, 'swap_accepted', 'Tarefa trocada',
      private.display_name(v_me) || ' assumiu "' || t.title || '" no lugar de '
        || private.display_name(s.requester_id) || '.',
      jsonb_build_object('task_id', t.id));
  end if;
end $$;

create or replace function public.cancel_task_swap(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.task_swap_requests
     set status = 'cancelled', responded_at = now()
   where id = p_id and requester_id = (select auth.uid()) and status = 'pending';
  if not found then raise exception 'Pedido não encontrado'; end if;
end $$;

revoke all on function private.tasks_cancel_swaps() from public, anon, authenticated;
revoke execute on function public.request_task_swap(uuid, uuid, text), public.respond_task_swap(uuid, boolean),
  public.cancel_task_swap(uuid) from public, anon;
grant execute on function public.request_task_swap(uuid, uuid, text), public.respond_task_swap(uuid, boolean),
  public.cancel_task_swap(uuid) to authenticated;

-- Exportação (LGPD) inclui os pedidos de troca.
create or replace function public.export_my_data()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Não autenticado'; end if;

  return jsonb_build_object(
    'gerado_em', now(),
    'conta', (select jsonb_build_object('id', u.id, 'email', u.email, 'criada_em', u.created_at,
                     'ultimo_login', u.last_sign_in_at,
                     'provedores', u.raw_app_meta_data -> 'providers')
                from auth.users u where u.id = v_me),
    'perfil', (select to_jsonb(p) from public.profiles p where p.id = v_me),
    'lar', (select jsonb_build_object('id', h.id, 'nome', h.name, 'criado_em', h.created_at)
              from public.households h
              join public.profiles p on p.household_id = h.id where p.id = v_me),
    'tarefas', coalesce((select jsonb_agg(to_jsonb(t) order by t.due_date)
                           from public.tasks t
                          where v_me in (t.created_by, t.assigned_to, t.completed_by)), '[]'),
    'tarefas_recorrentes', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at)
                                       from public.recurring_tasks r
                                      where r.created_by = v_me or v_me = any (r.rotation)), '[]'),
    'pedidos_de_troca', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                                    from public.task_swap_requests s
                                   where v_me in (s.requester_id, s.target_id)), '[]'),
    'historico_xp', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at)
                                from public.xp_events x where x.user_id = v_me), '[]'),
    'conquistas', coalesce((select jsonb_agg(to_jsonb(a) order by a.unlocked_at)
                              from public.user_achievements a where a.user_id = v_me), '[]'),
    'resgates', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at)
                            from public.reward_redemptions r where r.user_id = v_me), '[]'),
    'notificacoes', coalesce((select jsonb_agg(to_jsonb(n) order by n.created_at)
                                from public.notifications n where n.user_id = v_me), '[]'),
    'pedidos_de_vinculo', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at)
                                      from public.partner_requests r
                                     where v_me in (r.requester_id, r.target_id)), '[]'),
    'dispositivos_push', coalesce((select jsonb_agg(jsonb_build_object(
                                       'criado_em', s.created_at, 'navegador', s.user_agent))
                                     from public.push_subscriptions s where s.user_id = v_me), '[]')
  );
end $$;
