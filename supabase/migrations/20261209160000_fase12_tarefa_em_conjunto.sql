-- =====================================================================
-- Fase 12: tarefa em conjunto (vários responsáveis).
--
-- assigned_to continua sendo o responsável principal; co_assignees guarda
-- as outras pessoas. A coluna gerada "assignees" junta todos, para as
-- consultas. Quando alguém do grupo marca como feita, conta para todos:
-- cada responsável ganha os pontos, a sequência e as conquistas.
-- Tarefas em conjunto não entram no pedido de troca.
-- =====================================================================

alter table public.tasks
  add column co_assignees uuid[] not null default '{}' check (cardinality(co_assignees) <= 9),
  add column assignees uuid[] generated always as (array[assigned_to] || co_assignees) stored;
create index tasks_assignees_idx on public.tasks using gin (assignees);

grant update (co_assignees) on public.tasks to authenticated;

-- ---------------------------------------------------------------------
-- Gatilhos das tarefas
-- ---------------------------------------------------------------------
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
  else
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
         new.assigned_to is distinct from old.assigned_to or
         new.co_assignees is distinct from old.co_assignees) then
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
      new.co_assignees := old.co_assignees;
    end if;
    new.updated_at := now();
  end if;

  -- outros responsáveis: sem repetição, sem o principal, só gente do lar
  new.co_assignees := coalesce((select array_agg(distinct u) from unnest(new.co_assignees) u
                                 where u is not null and u <> new.assigned_to), '{}');
  if v_uid is not null and (tg_op = 'INSERT' or new.co_assignees is distinct from old.co_assignees)
     and exists (select 1 from unnest(new.co_assignees) u
                  where u <> v_uid and not private.same_household(u)) then
    raise exception 'Escolha apenas pessoas do seu lar';
  end if;

  return new;
end $$;

create or replace function private.tasks_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_u uuid;
begin
  if tg_op = 'INSERT' then
    if new.recurring_id is null and exists (select 1 from unnest(new.assignees) u where u <> new.created_by) then
      for v_u in select u from unnest(new.assignees) u where u <> new.created_by loop
        perform private.notify(v_u, 'task_assigned', 'Nova tarefa para você',
          private.display_name(new.created_by) || ' agendou "' || new.title || '" para '
            || to_char(new.due_date, 'DD/MM')
            || case when cardinality(new.assignees) > 1 then ' (em conjunto)' else '' end || '.',
          jsonb_build_object('task_id', new.id));
      end loop;
      perform private.check_achievements(new.created_by); -- "Organizador"
    end if;
    return new;
  end if;

  if new.status = 'done' and old.status <> 'done' then
    -- em conjunto: todos os responsáveis ganham os pontos
    foreach v_u in array new.assignees loop
      perform private.add_xp(v_u, new.points, 'task_done', new.id);
      perform private.bump_streak(v_u);
      perform private.check_achievements(v_u);
    end loop;
    for v_u in
      select distinct u from unnest(array[new.created_by] || new.assignees) as u
      where u is distinct from new.completed_by
    loop
      perform private.notify(v_u, 'task_done', 'Tarefa concluída',
        coalesce(private.display_name(new.completed_by), 'Alguém') || ' marcou "' || new.title || '" como feita.',
        jsonb_build_object('task_id', new.id));
    end loop;
  elsif old.status = 'done' and new.status <> 'done' then
    foreach v_u in array old.assignees loop
      perform private.add_xp(v_u, -old.points, 'task_undone', new.id);
    end loop;
  end if;

  return new;
end $$;

-- ---------------------------------------------------------------------
-- Permissões: qualquer responsável vê e marca a tarefa
-- ---------------------------------------------------------------------
drop policy "ver tarefas do lar" on public.tasks;
create policy "ver tarefas do lar" on public.tasks
  for select to authenticated using (
    created_by = (select auth.uid()) or (select auth.uid()) = any (assignees)
    or private.same_household(assigned_to) or private.same_household(created_by)
  );
drop policy "autor ou responsável atualiza" on public.tasks;
create policy "autor ou responsável atualiza" on public.tasks
  for update to authenticated
  using (created_by = (select auth.uid()) or (select auth.uid()) = any (assignees))
  with check (
    (created_by = (select auth.uid()) or (select auth.uid()) = any (assignees))
    and (assigned_to = (select auth.uid()) or private.same_household(assigned_to))
  );

-- ---------------------------------------------------------------------
-- Funções que contavam só o responsável principal
-- ---------------------------------------------------------------------
create or replace function private.achievement_progress(p_user uuid)
returns table (code text, progress integer) language sql stable security definer set search_path = '' as $$
  with feitas as (
    select t.* from public.tasks t where p_user = any (t.assignees) and t.status = 'done'
  ), p as (select * from public.profiles where id = p_user)
  select 'primeira_tarefa', (select count(*)::int from feitas)
  union all select 'dez_tarefas', (select count(*)::int from feitas)
  union all select 'cinquenta', (select count(*)::int from feitas)
  union all select 'cem', (select count(*)::int from feitas)
  union all select 'streak_3', (select longest_streak from p)
  union all select 'streak_7', (select longest_streak from p)
  union all select 'streak_30', (select longest_streak from p)
  union all select 'chef', (select count(*)::int from feitas where category = 'cozinha')
  union all select 'brilho', (select count(*)::int from feitas where category = 'limpeza')
  union all select 'varal', (select count(*)::int from feitas where category = 'roupas')
  union all select 'bichos', (select count(*)::int from feitas where category = 'pets')
  union all select 'parceiro', (select count(*)::int from feitas where created_by <> p_user)
  union all select 'organizador', (select count(*)::int from public.tasks
                                   where created_by = p_user and not (assignees <@ array[p_user]) and recurring_id is null)
  union all select 'epico', (select count(*)::int from feitas where points >= 35)
  union all select 'madrugador', (select count(*)::int from feitas
                                  where extract(hour from completed_at at time zone 'America/Sao_Paulo') < 8);
$$;

create or replace function public.my_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  with eu as (select (select auth.uid()) as id),
  feitas as (
    select t.*, (t.completed_at at time zone 'America/Sao_Paulo') as quando
    from public.tasks t, eu where eu.id = any (t.assignees) and t.status = 'done' and t.completed_at is not null
  )
  select jsonb_build_object(
    'total', (select count(*) from feitas),
    'ultimos_30', (select count(*) from feitas where quando >= (now() at time zone 'America/Sao_Paulo') - interval '30 days'),
    'no_prazo', (select count(*) from feitas where quando::date <= due_date),
    'xp_tarefas', (select coalesce(sum(points), 0) from feitas),
    'pedidas_por_outros', (select count(*) from feitas, eu where created_by <> eu.id),
    'agendadas_para_outros', (select count(*) from public.tasks t, eu where t.created_by = eu.id and not (t.assignees <@ array[eu.id])),
    'pendentes', (select count(*) from public.tasks t, eu where eu.id = any (t.assignees) and t.status = 'pending'),
    'por_categoria', (select coalesce(jsonb_object_agg(category, n), '{}'::jsonb)
                      from (select category, count(*) n from feitas group by category) c),
    'por_dia_semana', (select coalesce(jsonb_object_agg(dow, n), '{}'::jsonb)
                       from (select extract(isodow from quando)::int dow, count(*) n from feitas group by 1) d),
    'por_hora', (select coalesce(jsonb_object_agg(faixa, n), '{}'::jsonb)
                 from (select case when extract(hour from quando) < 12 then 'manha'
                                   when extract(hour from quando) < 18 then 'tarde' else 'noite' end faixa,
                              count(*) n from feitas group by 1) h)
  );
$$;

create or replace function private.queue_weekly_summary()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_inicio date := v_hoje - (extract(isodow from v_hoje)::int - 1); -- segunda
  r record;
  v_placar text;
  v_n integer := 0;
begin
  for r in
    select p.id, p.household_id,
           (select count(*) from public.tasks t
             where p.id = any (t.assignees) and t.status = 'done'
               and t.due_date between v_inicio and v_hoje) as feitas,
           (select count(*) from public.tasks t
             where p.id = any (t.assignees) and t.status = 'pending'
               and t.due_date between v_inicio and v_hoje) as pendentes
      from public.profiles p
  loop
    if exists (select 1 from public.notifications
                where user_id = r.id and type = 'weekly_summary'
                  and (created_at at time zone 'America/Sao_Paulo')::date = v_hoje) then
      continue;
    end if;

    if r.household_id is not null then
      select string_agg(
               case pos when 1 then '🥇 ' when 2 then '🥈 ' when 3 then '🥉 ' else pos || 'º ' end
                 || split_part(nome, ' ', 1) || ' ' || pts || ' XP', ' · ' order by pos)
        into v_placar
        from (select m.display_name as nome,
                     coalesce(sum(t.points), 0) as pts,
                     rank() over (order by coalesce(sum(t.points), 0) desc) as pos
                from public.profiles m
                left join public.tasks t
                  on m.id = any (t.assignees) and t.status = 'done'
                 and t.due_date between v_inicio and v_hoje
               where m.household_id = r.household_id
               group by m.id, m.display_name) s;
      -- lar sem nenhuma tarefa na semana: não incomoda
      if not exists (select 1 from public.tasks t join public.profiles m on m.id = any (t.assignees)
                      where m.household_id = r.household_id
                        and t.due_date between v_inicio and v_hoje and t.status <> 'cancelled') then
        continue;
      end if;
    else
      if r.feitas = 0 and r.pendentes = 0 then continue; end if;
      v_placar := null;
    end if;

    perform private.notify(r.id, 'weekly_summary', 'Resumo da semana 🏆',
      concat_ws(' — ', v_placar,
        'Você concluiu ' || r.feitas || case when r.feitas = 1 then ' tarefa' else ' tarefas' end
          || case when r.pendentes > 0 then ' e ficou ' || r.pendentes || ' pendente'
                    || case when r.pendentes > 1 then 's' else '' end else '' end || '.'),
      jsonb_build_object('url', '/?semana=' || v_inicio));
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create or replace function private.queue_daily_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  r record;
  n integer := 0;
begin
  for r in
    select a.uid,
           count(*) filter (where t.due_date = v_hoje) as hoje,
           count(*) filter (where t.due_date < v_hoje) as atrasadas,
           string_agg(t.title, ', ' order by t.due_time nulls last) filter (where t.due_date = v_hoje) as titulos
    from public.tasks t
    cross join lateral unnest(t.assignees) as a(uid)
    where t.status = 'pending' and t.due_date <= v_hoje and t.due_date >= v_hoje - 14
    group by a.uid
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
  if cardinality(t.co_assignees) > 0 then raise exception 'Tarefas em conjunto não podem ser trocadas'; end if;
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
                          where v_me in (t.created_by, t.completed_by) or v_me = any (t.assignees)), '[]'),
    'tarefas_recorrentes', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at)
                                       from public.recurring_tasks r
                                      where r.created_by = v_me or v_me = any (r.rotation)), '[]'),
    'pedidos_de_troca', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                                    from public.task_swap_requests s
                                   where v_me in (s.requester_id, s.target_id)), '[]'),
    'lista_de_compras', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at)
                                    from public.shopping_items c
                                   where v_me in (c.created_by, c.checked_by)), '[]'),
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
