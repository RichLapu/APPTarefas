-- =====================================================================
-- Fase 4: conquistas, sequência de dias (streak), moedas e prêmios do lar.
-- XP nunca é gasto (define o nível); moedas são ganhas junto e gastas em prêmios.
-- =====================================================================

alter table public.profiles
  add column coins integer not null default 0 check (coins >= 0),
  add column current_streak integer not null default 0,
  add column longest_streak integer not null default 0,
  add column last_active_date date;
update public.profiles set coins = xp;

-- ---------------------------------------------------------------------
-- Conquistas
-- ---------------------------------------------------------------------
create table public.achievements (
  code        text primary key,
  name        text not null,
  description text not null,
  icon        text not null,
  xp_bonus    integer not null default 0,
  goal        integer not null default 1,
  sort        integer not null default 0
);

insert into public.achievements (code, name, description, icon, xp_bonus, goal, sort) values
  ('primeira_tarefa', 'Primeiro passo',      'Conclua sua primeira tarefa',                 '🎯', 10,  1,   10),
  ('dez_tarefas',     'Pegando o ritmo',     'Conclua 10 tarefas',                          '🔟', 20,  10,  20),
  ('cinquenta',       'Máquina da casa',     'Conclua 50 tarefas',                          '⚙️', 50,  50,  30),
  ('cem',             'Lenda doméstica',     'Conclua 100 tarefas',                         '🏛️', 100, 100, 40),
  ('streak_3',        'Embalado',            'Faça tarefas 3 dias seguidos',                '🔥', 15,  3,   50),
  ('streak_7',        'Semana perfeita',     'Faça tarefas 7 dias seguidos',                '📅', 40,  7,   60),
  ('streak_30',       'Imparável',           'Faça tarefas 30 dias seguidos',               '💎', 150, 30,  70),
  ('chef',            'Chef da casa',        'Conclua 10 tarefas de cozinha',               '🍳', 25,  10,  80),
  ('brilho',          'Brilho total',        'Conclua 10 tarefas de limpeza',               '🧹', 25,  10,  90),
  ('varal',           'Mestre do varal',     'Conclua 10 tarefas de roupas',                '👕', 25,  10,  100),
  ('bichos',          'Amigo dos bichos',    'Conclua 10 tarefas de pets',                  '🐾', 25,  10,  110),
  ('parceiro',        'Parceria de verdade', 'Conclua 10 tarefas que outra pessoa pediu',   '🤝', 25,  10,  120),
  ('organizador',     'Organizador',         'Agende 20 tarefas para outras pessoas',       '📋', 20,  20,  130),
  ('epico',           'Épico!',              'Conclua uma tarefa épica',                    '🏆', 15,  1,   140),
  ('madrugador',      'Madrugador',          'Conclua uma tarefa antes das 8h',             '🌅', 10,  1,   150);

create table public.user_achievements (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  code        text not null references public.achievements(code) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);
create index user_achievements_code_idx on public.user_achievements(code);

alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
revoke all on public.achievements, public.user_achievements from anon;
revoke insert, update, delete on public.achievements, public.user_achievements from authenticated;
create policy "todos veem o catálogo" on public.achievements for select to authenticated using (true);
create policy "ver conquistas do lar" on public.user_achievements for select to authenticated
  using (user_id = (select auth.uid()) or private.same_household(user_id));

-- Progresso de cada conquista para uma pessoa (usado pelo gatilho e pela tela).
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
  union all select 'organizador', (select count(*)::int from public.tasks where created_by = p_user and assigned_to <> p_user)
  union all select 'epico', (select count(*)::int from feitas where points >= 35)
  union all select 'madrugador', (select count(*)::int from feitas
                                  where extract(hour from completed_at at time zone 'America/Sao_Paulo') < 8);
$$;

-- Tela de conquistas: progresso de quem está logado.
create or replace function public.my_achievement_progress()
returns table (code text, progress integer) language sql stable security definer set search_path = '' as $$
  select * from private.achievement_progress((select auth.uid()));
$$;
revoke execute on function public.my_achievement_progress() from public, anon;
grant execute on function public.my_achievement_progress() to authenticated;

create or replace function private.check_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a record;
begin
  for a in
    select ac.code, ac.name, ac.icon, ac.xp_bonus
    from private.achievement_progress(p_user) pr
    join public.achievements ac on ac.code = pr.code
    where pr.progress >= ac.goal
      and not exists (select 1 from public.user_achievements ua where ua.user_id = p_user and ua.code = ac.code)
    order by ac.sort
  loop
    insert into public.user_achievements (user_id, code) values (p_user, a.code) on conflict do nothing;
    if a.xp_bonus > 0 then
      perform private.add_xp(p_user, a.xp_bonus, 'achievement', null);
    end if;
    perform private.notify(p_user, 'achievement', 'Conquista desbloqueada! ' || a.icon,
      a.name || case when a.xp_bonus > 0 then ' · +' || a.xp_bonus || ' XP' else '' end,
      jsonb_build_object('url', '/conquistas', 'code', a.code));
  end loop;
end $$;

-- add_xp passa a mexer nas moedas também.
create or replace function private.add_xp(p_user uuid, p_amount integer, p_reason text, p_task uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old_level int;
  v_new_level int;
begin
  insert into public.xp_events (user_id, task_id, amount, reason)
  values (p_user, p_task, p_amount, p_reason);

  select level into v_old_level from public.profiles where id = p_user;

  update public.profiles
     set xp = greatest(xp + p_amount, 0),
         coins = greatest(coins + p_amount, 0),
         level = private.level_for_xp(greatest(xp + p_amount, 0))
   where id = p_user
  returning level into v_new_level;

  if v_new_level > v_old_level then
    perform private.notify(p_user, 'level_up', 'Subiu de nível! ⭐',
      'Você chegou ao nível ' || v_new_level || '.', jsonb_build_object('level', v_new_level, 'url', '/conquistas'));
  end if;
end $$;

-- Sequência: dias seguidos (horário de Brasília) com pelo menos uma tarefa feita.
create or replace function private.bump_streak(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  update public.profiles
     set current_streak = case
           when last_active_date = v_hoje then current_streak
           when last_active_date = v_hoje - 1 then current_streak + 1
           else 1 end,
         longest_streak = greatest(longest_streak, case
           when last_active_date = v_hoje then current_streak
           when last_active_date = v_hoje - 1 then current_streak + 1
           else 1 end),
         last_active_date = v_hoje
   where id = p_user;
end $$;

create or replace function private.tasks_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_recipient uuid;
begin
  if tg_op = 'INSERT' then
    if new.assigned_to <> new.created_by then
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

-- ---------------------------------------------------------------------
-- Prêmios do lar
-- ---------------------------------------------------------------------
create table public.rewards (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  title         text not null check (char_length(title) between 1 and 60),
  emoji         text not null default '🎁' check (char_length(emoji) <= 8),
  cost          integer not null check (cost between 10 and 5000),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create index rewards_household_idx on public.rewards(household_id) where active;
create index rewards_created_by_idx on public.rewards(created_by);

create table public.reward_redemptions (
  id            uuid primary key default gen_random_uuid(),
  reward_id     uuid references public.rewards(id) on delete set null,
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  title         text not null,
  emoji         text not null,
  cost          integer not null,
  status        text not null default 'pending' check (status in ('pending','delivered','cancelled')),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  resolved_by   uuid references public.profiles(id) on delete set null
);
create index reward_redemptions_household_idx on public.reward_redemptions(household_id, created_at desc);
create index reward_redemptions_user_idx on public.reward_redemptions(user_id);
create index reward_redemptions_reward_idx on public.reward_redemptions(reward_id);
create index reward_redemptions_resolved_by_idx on public.reward_redemptions(resolved_by);

alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;
revoke all on public.rewards, public.reward_redemptions from anon;
revoke update on public.rewards from authenticated;
grant update (title, emoji, cost, active) on public.rewards to authenticated;
revoke insert, update, delete on public.reward_redemptions from authenticated;

create policy "membros veem prêmios" on public.rewards for select to authenticated
  using (household_id = (select private.my_household()));
create policy "membros criam prêmios" on public.rewards for insert to authenticated
  with check (household_id = (select private.my_household()) and created_by = (select auth.uid()));
create policy "membros editam prêmios" on public.rewards for update to authenticated
  using (household_id = (select private.my_household()))
  with check (household_id = (select private.my_household()));
create policy "membros veem resgates" on public.reward_redemptions for select to authenticated
  using (household_id = (select private.my_household()));

create or replace function public.redeem_reward(p_reward uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  r public.rewards;
  v_id uuid;
  v_outro uuid;
begin
  select * into r from public.rewards
   where id = p_reward and active and household_id = private.my_household();
  if r.id is null then raise exception 'Prêmio não encontrado'; end if;

  update public.profiles set coins = coins - r.cost where id = v_me and coins >= r.cost;
  if not found then raise exception 'Moedas insuficientes'; end if;

  insert into public.reward_redemptions (reward_id, household_id, user_id, title, emoji, cost)
  values (r.id, r.household_id, v_me, r.title, r.emoji, r.cost) returning id into v_id;

  for v_outro in select id from public.profiles where household_id = r.household_id and id <> v_me loop
    perform private.notify(v_outro, 'reward_redeemed', 'Prêmio resgatado ' || r.emoji,
      private.display_name(v_me) || ' resgatou "' || r.title || '". Combine quando entregar!',
      jsonb_build_object('url', '/premios'));
  end loop;
  return v_id;
end $$;

-- Outro membro marca como entregue; quem resgatou pode cancelar enquanto pendente (devolve moedas).
create or replace function public.resolve_redemption(p_id uuid, p_delivered boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  x public.reward_redemptions;
begin
  select * into x from public.reward_redemptions
   where id = p_id and household_id = private.my_household() for update;
  if x.id is null then raise exception 'Resgate não encontrado'; end if;
  if x.status <> 'pending' then raise exception 'Esse resgate já foi resolvido'; end if;

  if p_delivered then
    if x.user_id = v_me then raise exception 'Quem entrega o prêmio é outra pessoa do lar'; end if;
    update public.reward_redemptions set status = 'delivered', resolved_at = now(), resolved_by = v_me where id = x.id;
    perform private.notify(x.user_id, 'reward_delivered', 'Prêmio entregue ' || x.emoji,
      private.display_name(v_me) || ' marcou "' || x.title || '" como entregue. Aproveite!',
      jsonb_build_object('url', '/premios'));
  else
    if x.user_id <> v_me then raise exception 'Só quem resgatou pode cancelar'; end if;
    update public.reward_redemptions set status = 'cancelled', resolved_at = now(), resolved_by = v_me where id = x.id;
    update public.profiles set coins = coins + x.cost where id = x.user_id;
  end if;
end $$;

revoke execute on function public.redeem_reward(uuid), public.resolve_redemption(uuid, boolean) from public, anon;
grant execute on function public.redeem_reward(uuid), public.resolve_redemption(uuid, boolean) to authenticated;
revoke all on function private.achievement_progress(uuid), private.check_achievements(uuid),
  private.bump_streak(uuid), private.add_xp(uuid, integer, text, uuid), private.tasks_after_change()
  from public, anon, authenticated;

-- Quem já tem tarefas feitas recebe as conquistas que já merece.
select private.check_achievements(id) from public.profiles;

-- Prêmios de exemplo para os lares que já existem.
insert into public.rewards (household_id, created_by, title, emoji, cost)
select h.id, h.owner_id, x.title, x.emoji, x.cost
from public.households h
cross join (values ('Escolher o filme da noite', '🎬', 50), ('Café da manhã na cama', '🥐', 120),
                   ('Folga de uma tarefa', '😴', 80), ('Jantar fora', '🍝', 400)) as x(title, emoji, cost);

-- Lares novos já nascem com alguns prêmios de exemplo (podem ser editados/removidos).
create or replace function private.seed_rewards()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.rewards (household_id, created_by, title, emoji, cost)
  select new.id, new.owner_id, x.title, x.emoji, x.cost
  from (values ('Escolher o filme da noite', '🎬', 50), ('Café da manhã na cama', '🥐', 120),
               ('Folga de uma tarefa', '😴', 80), ('Jantar fora', '🍝', 400)) as x(title, emoji, cost);
  return new;
end $$;
revoke all on function private.seed_rewards() from public, anon, authenticated;
create trigger households_seed_rewards after insert on public.households
  for each row execute function private.seed_rewards();
