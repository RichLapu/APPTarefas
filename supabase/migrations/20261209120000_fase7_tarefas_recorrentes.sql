-- =====================================================================
-- Fase 7: tarefas recorrentes com rodízio entre os membros do lar.
--
-- Uma "regra" (recurring_tasks) diz o que fazer, em que dias da semana
-- e quem participa do rodízio. O banco gera as tarefas comuns (tasks)
-- para os próximos 14 dias, ao criar/editar a regra e todo dia pelo cron.
-- generated_until marca até onde já foi gerado: uma tarefa que alguém
-- apagou não volta a aparecer.
-- =====================================================================

create table public.recurring_tasks (
  id               uuid primary key default gen_random_uuid(),
  created_by       uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 120),
  description      text check (char_length(description) <= 1000),
  category         text not null default 'geral' check (char_length(category) <= 30),
  points           integer not null default 10 check (points between 1 and 50),
  due_time         time,
  weekdays         smallint[] not null
                   check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]),
  interval_weeks   smallint not null default 1 check (interval_weeks between 1 and 4),
  rotation         uuid[] not null check (cardinality(rotation) between 1 and 10),
  start_date       date not null,
  end_date         date check (end_date is null or end_date >= start_date),
  active           boolean not null default true,
  generated_until  date,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index recurring_tasks_created_by_idx on public.recurring_tasks(created_by);

alter table public.tasks
  add column recurring_id uuid references public.recurring_tasks(id) on delete set null;
create index tasks_recurring_idx on public.tasks(recurring_id, due_date);

-- ---------------------------------------------------------------------
-- Funções
-- ---------------------------------------------------------------------
create or replace function private.today_br()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- Dias em que a regra cai, até p_until, com o número da ocorrência (0, 1, 2...).
-- O número define de quem é a vez no rodízio, sem precisar guardar estado.
create or replace function private.recurring_occurrences(r public.recurring_tasks, p_until date)
returns table (d date, n integer) language sql stable set search_path = '' as $$
  select g::date, (row_number() over (order by g) - 1)::int
  from generate_series(r.start_date, least(p_until, coalesce(r.end_date, p_until)), interval '1 day') g
  where extract(isodow from g)::smallint = any (r.weekdays)
    and ((g::date - date_trunc('week', r.start_date)::date) / 7) % r.interval_weeks = 0;
$$;

-- Gera as tarefas que faltam de uma regra (até hoje + 13 dias).
-- p_reset: apaga as pendentes de hoje em diante e gera de novo (após editar).
create or replace function private.sync_recurring(p_id uuid, p_reset boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r public.recurring_tasks;
  v_hoje date := private.today_br();
  v_horizonte date := private.today_br() + 13;
  v_house uuid;
  v_membros uuid[];
  v_n integer := 0;
begin
  select * into r from public.recurring_tasks where id = p_id for update;
  if r.id is null then return 0; end if;

  if p_reset then
    delete from public.tasks
     where recurring_id = r.id and status = 'pending' and due_date >= v_hoje;
    update public.recurring_tasks set generated_until = null where id = r.id;
    r.generated_until := null;
  end if;

  if not r.active then return 0; end if;

  -- Rodízio só com quem ainda é do lar de quem criou (ou a própria pessoa).
  select household_id into v_house from public.profiles where id = r.created_by;
  select coalesce(array_agg(m order by ord), '{}') into v_membros
    from unnest(r.rotation) with ordinality as x(m, ord)
   where m = r.created_by
      or (v_house is not null and exists (
            select 1 from public.profiles p where p.id = m and p.household_id = v_house));
  if cardinality(v_membros) = 0 then
    v_membros := array[r.created_by];
  end if;

  -- autoriza o tasks_guard a aceitar recurring_id só durante este insert
  perform set_config('app.recurring_sync', 'on', true);
  insert into public.tasks (created_by, assigned_to, title, description, category, points,
                            due_date, due_time, recurring_id)
  select r.created_by, v_membros[(o.n % cardinality(v_membros)) + 1], r.title, r.description,
         r.category, r.points, o.d, r.due_time, r.id
    from private.recurring_occurrences(r, v_horizonte) o
   where o.d >= v_hoje
     and o.d > coalesce(r.generated_until, '-infinity'::date);
  get diagnostics v_n = row_count;
  perform set_config('app.recurring_sync', '', true);

  update public.recurring_tasks
     set generated_until = greatest(coalesce(generated_until, v_horizonte), v_horizonte)
   where id = r.id;
  return v_n;
end $$;

-- Cron diário: estende todas as regras ativas.
create or replace function private.sync_all_recurring()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in
    select id from public.recurring_tasks
     where active and (end_date is null or end_date >= private.today_br())
       and (generated_until is null or generated_until < private.today_br() + 13)
  loop
    v_total := v_total + private.sync_recurring(v_id);
  end loop;
  return v_total;
end $$;

-- ---------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------
create or replace function private.recurring_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_m uuid;
begin
  if tg_op = 'UPDATE' then
    if new.created_by <> old.created_by then
      raise exception 'Não é permitido alterar quem criou a regra';
    end if;
  end if;

  -- sem repetidos, mantendo a ordem do rodízio
  select array_agg(m order by ord) into new.rotation
    from (select m, min(ord) as ord from unnest(new.rotation) with ordinality as x(m, ord) group by m) s;

  if v_uid is not null then
    foreach v_m in array new.rotation loop
      -- só valida quem entrou agora (quem saiu do lar depois fica de fora na geração)
      if v_m <> v_uid and not private.same_household(v_m)
         and (tg_op = 'INSERT' or not v_m = any (old.rotation)) then
        raise exception 'O rodízio só pode ter pessoas do seu lar';
      end if;
    end loop;
  end if;

  new.weekdays := (select array_agg(distinct w order by w) from unnest(new.weekdays) w);
  new.updated_at := now();
  return new;
end $$;

create trigger recurring_guard before insert or update on public.recurring_tasks
  for each row execute function private.recurring_guard();

create or replace function private.recurring_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_m uuid;
begin
  if tg_op = 'INSERT' then
    perform private.sync_recurring(new.id);
    foreach v_m in array new.rotation loop
      if v_m <> new.created_by then
        perform private.notify(v_m, 'recurring_created', 'Nova tarefa recorrente',
          private.display_name(new.created_by) || ' colocou você em "' || new.title || '"'
            || case when cardinality(new.rotation) > 1 then ' (em rodízio).' else '.' end,
          jsonb_build_object('url', '/tarefas/recorrentes'));
      end if;
    end loop;
  elsif (new.title, new.description, new.category, new.points, new.due_time, new.weekdays,
         new.interval_weeks, new.rotation, new.start_date, new.end_date, new.active)
        is distinct from
        (old.title, old.description, old.category, old.points, old.due_time, old.weekdays,
         old.interval_weeks, old.rotation, old.start_date, old.end_date, old.active) then
    perform private.sync_recurring(new.id, true);
  end if;
  return null;
end $$;

create trigger recurring_after_change after insert or update on public.recurring_tasks
  for each row execute function private.recurring_after_change();

-- Ao apagar a regra, somem as tarefas futuras ainda pendentes; o histórico fica.
create or replace function private.recurring_before_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tasks
   where recurring_id = old.id and status = 'pending' and due_date >= private.today_br();
  return old;
end $$;

create trigger recurring_before_delete before delete on public.recurring_tasks
  for each row execute function private.recurring_before_delete();

-- Ninguém liga uma tarefa a uma regra pelo navegador (no UPDATE a coluna
-- já fica fora do grant, e o ON DELETE SET NULL precisa conseguir limpá-la).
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

  if v_uid is not null and v_uid <> old.created_by and (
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

-- Tarefas geradas pela regra não disparam um aviso cada uma (o aviso vai
-- uma vez, ao criar a regra) nem contam para a conquista "Organizador".
create or replace function private.tasks_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_recipient uuid;
begin
  if tg_op = 'INSERT' then
    if new.assigned_to <> new.created_by and new.recurring_id is null then
      perform private.notify(new.assigned_to, 'task_assigned', 'Nova tarefa para você',
        private.display_name(new.created_by) || ' agendou "' || new.title || '" para '
          || to_char(new.due_date, 'DD/MM') || '.',
        jsonb_build_object('task_id', new.id));
      perform private.check_achievements(new.created_by); -- "Organizador"
    end if;
    return new;
  end if;

  if new.status = 'done' and old.status <> 'done' then
    perform private.add_xp(new.assigned_to, new.points, 'task_done', new.id);
    perform private.bump_streak(new.assigned_to);
    perform private.check_achievements(new.assigned_to);
    for v_recipient in
      select distinct u from unnest(array[new.created_by, new.assigned_to]) as u
      where u is distinct from new.completed_by
    loop
      perform private.notify(v_recipient, 'task_done', 'Tarefa concluída',
        coalesce(private.display_name(new.completed_by), 'Alguém') || ' marcou "' || new.title || '" como feita.',
        jsonb_build_object('task_id', new.id));
    end loop;
  elsif old.status = 'done' and new.status <> 'done' then
    perform private.add_xp(old.assigned_to, -old.points, 'task_undone', new.id);
  end if;

  return new;
end $$;

create or replace function private.achievement_progress(p_user uuid)
returns table (code text, progress integer) language sql stable security definer set search_path = '' as $$
  with feitas as (
    select t.* from public.tasks t where t.assigned_to = p_user and t.status = 'done'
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
                                   where created_by = p_user and assigned_to <> p_user and recurring_id is null)
  union all select 'epico', (select count(*)::int from feitas where points >= 35)
  union all select 'madrugador', (select count(*)::int from feitas
                                  where extract(hour from completed_at at time zone 'America/Sao_Paulo') < 8);
$$;

-- Exportação (LGPD) passa a incluir as regras recorrentes.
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

-- ---------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------
revoke all on function private.today_br(), private.recurring_occurrences(public.recurring_tasks, date),
  private.sync_recurring(uuid, boolean), private.sync_all_recurring(),
  private.recurring_guard(), private.recurring_after_change(), private.recurring_before_delete()
  from public, anon, authenticated;

alter table public.recurring_tasks enable row level security;
revoke all on public.recurring_tasks from anon;
revoke insert, update on public.recurring_tasks from authenticated;
grant insert (title, description, category, points, due_time, weekdays, interval_weeks, rotation,
              start_date, end_date, active)
  on public.recurring_tasks to authenticated;
grant update (title, description, category, points, due_time, weekdays, interval_weeks, rotation,
              start_date, end_date, active)
  on public.recurring_tasks to authenticated;

create policy "ver regras do lar" on public.recurring_tasks
  for select to authenticated using (
    created_by = (select auth.uid()) or private.same_household(created_by)
  );
create policy "criar regra" on public.recurring_tasks
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "autor edita regra" on public.recurring_tasks
  for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "autor apaga regra" on public.recurring_tasks
  for delete to authenticated using (created_by = (select auth.uid()));

-- Uma vez por dia, logo depois da meia-noite em Brasília.
select cron.schedule('gerar-recorrentes', '10 3 * * *', 'select private.sync_all_recurring()');
