-- =====================================================================
-- APPTarefas — Fase 1: lares, perfis, vínculo por código, tarefas,
-- XP e fila de notificações. Tudo protegido por RLS.
-- =====================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------
create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Nosso lar' check (char_length(name) between 1 and 40),
  owner_id    uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  avatar        jsonb not null default '{}'::jsonb,
  pair_code     text not null unique,
  household_id  uuid references public.households(id) on delete set null,
  xp            integer not null default 0 check (xp >= 0),
  level         integer not null default 1,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index profiles_household_idx on public.profiles(household_id);

create table public.partner_requests (
  id            uuid primary key default gen_random_uuid(),
  requester_id  uuid not null references public.profiles(id) on delete cascade,
  target_id     uuid not null references public.profiles(id) on delete cascade,
  status        text not null default 'pending'
                check (status in ('pending','accepted','declined','cancelled')),
  created_at    timestamptz not null default now(),
  responded_at  timestamptz,
  check (requester_id <> target_id)
);
create unique index partner_requests_one_pending
  on public.partner_requests(requester_id, target_id) where status = 'pending';
create index partner_requests_target_idx
  on public.partner_requests(target_id) where status = 'pending';

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  created_by    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  assigned_to   uuid not null references public.profiles(id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  description   text check (char_length(description) <= 1000),
  category      text not null default 'geral' check (char_length(category) <= 30),
  points        integer not null default 10 check (points between 1 and 50),
  due_date      date not null,
  due_time      time,
  status        text not null default 'pending' check (status in ('pending','done','cancelled')),
  completed_at  timestamptz,
  completed_by  uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index tasks_assigned_due_idx on public.tasks(assigned_to, due_date);
create index tasks_created_by_idx  on public.tasks(created_by);
create index tasks_completed_by_idx on public.tasks(completed_by);

create table public.xp_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  task_id     uuid references public.tasks(id) on delete set null,
  amount      integer not null,
  reason      text not null,
  created_at  timestamptz not null default now()
);
create index xp_events_user_idx on public.xp_events(user_id, created_at desc);
create index xp_events_task_idx on public.xp_events(task_id);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  pushed_at   timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
create index notifications_unpushed_idx on public.notifications(created_at) where pushed_at is null;

-- ---------------------------------------------------------------------
-- Funções auxiliares (schema private: não expostas pela API)
-- ---------------------------------------------------------------------
create or replace function private.same_household(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles me
    join public.profiles o on o.household_id = me.household_id
    where me.id = (select auth.uid()) and o.id = other and me.household_id is not null
  );
$$;

create or replace function private.my_household()
returns uuid language sql stable security definer set search_path = '' as $$
  select household_id from public.profiles where id = (select auth.uid());
$$;

create or replace function private.level_for_xp(p_xp integer)
returns integer language sql immutable set search_path = '' as $$
  -- Nível 2 = 50 XP, 3 = 200, 4 = 450, 5 = 800 ...
  select floor(sqrt(greatest(p_xp, 0) / 50.0))::int + 1;
$$;

create or replace function private.generate_pair_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0/O/1/I
  code text;
  bytes bytea;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    code := '';
    for i in 0..7 loop
      code := code || substr(alphabet, 1 + (get_byte(bytes, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.profiles where pair_code = code);
  end loop;
  return code;
end $$;

create or replace function private.notify(
  p_user uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, data)
  values (p_user, p_type, p_title, p_body, coalesce(p_data, '{}'::jsonb));
$$;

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
         level = private.level_for_xp(greatest(xp + p_amount, 0))
   where id = p_user
  returning level into v_new_level;

  if v_new_level > v_old_level then
    perform private.notify(p_user, 'level_up', 'Subiu de nível!',
      'Você chegou ao nível ' || v_new_level || '.', jsonb_build_object('level', v_new_level));
  end if;
end $$;

create or replace function private.display_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select display_name from public.profiles where id = p_user;
$$;

-- ---------------------------------------------------------------------
-- Gatilhos
-- ---------------------------------------------------------------------

-- Cria o perfil assim que a conta é criada (e-mail, Google ou GitHub).
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar, pair_code)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      nullif(trim(new.raw_user_meta_data->>'user_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Usuário'), 40),
    jsonb_strip_nulls(jsonb_build_object('photo_url', new.raw_user_meta_data->>'avatar_url')),
    private.generate_pair_code()
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Regras de negócio das tarefas que o RLS sozinho não cobre.
create or replace function private.tasks_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.completed_at := null;
    new.completed_by := null;
    return new;
  end if;

  if new.created_by <> old.created_by then
    raise exception 'Não é permitido alterar quem criou a tarefa';
  end if;

  -- Quem não criou a tarefa só pode mudar o status (evita inflar pontos).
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
    -- já concluída: pontos e autor da conclusão ficam congelados
    new.completed_at := old.completed_at;
    new.completed_by := old.completed_by;
    new.points := old.points;
  end if;

  new.updated_at := now();
  return new;
end $$;

create trigger tasks_guard before insert or update on public.tasks
  for each row execute function private.tasks_guard();

-- XP e notificações depois de criar/concluir tarefas.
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
    end if;
    return new;
  end if;

  if new.status = 'done' and old.status <> 'done' then
    if new.completed_by is not null then
      perform private.add_xp(new.completed_by, new.points, 'task_done', new.id);
    end if;
    for v_recipient in
      select distinct u from unnest(array[new.created_by, new.assigned_to]) as u
      where u is distinct from new.completed_by
    loop
      perform private.notify(v_recipient, 'task_done', 'Tarefa concluída',
        coalesce(private.display_name(new.completed_by), 'Alguém') || ' concluiu "' || new.title || '".',
        jsonb_build_object('task_id', new.id));
    end loop;
  elsif old.status = 'done' and new.status <> 'done' and old.completed_by is not null then
    perform private.add_xp(old.completed_by, -old.points, 'task_undone', new.id);
  end if;

  return new;
end $$;

create trigger tasks_after_change after insert or update on public.tasks
  for each row execute function private.tasks_after_change();

-- Aviso ao receber pedido de vínculo.
create or replace function private.partner_request_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(new.target_id, 'partner_request', 'Pedido para entrar no lar',
    private.display_name(new.requester_id) || ' quer se juntar ao seu lar.',
    jsonb_build_object('request_id', new.id));
  return new;
end $$;

create trigger partner_request_created after insert on public.partner_requests
  for each row execute function private.partner_request_created();

-- ---------------------------------------------------------------------
-- Funções chamadas pelo app (RPC)
-- ---------------------------------------------------------------------

-- Envia pedido para o dono do código. Quem pediu entra no lar dele ao aceitar.
create or replace function public.send_partner_request(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_target uuid;
  v_id uuid;
begin
  if v_me is null then raise exception 'Não autenticado'; end if;

  select id into v_target from public.profiles
   where pair_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));

  if v_target is null then raise exception 'Código não encontrado'; end if;
  if v_target = v_me then raise exception 'Esse é o seu próprio código'; end if;
  if private.same_household(v_target) then raise exception 'Vocês já estão no mesmo lar'; end if;
  if exists (select 1 from public.partner_requests
              where status = 'pending'
                and ((requester_id = v_me and target_id = v_target)
                  or (requester_id = v_target and target_id = v_me))) then
    raise exception 'Já existe um pedido pendente entre vocês';
  end if;
  if (select count(*) from public.partner_requests
       where requester_id = v_me and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Muitos pedidos em pouco tempo. Tente mais tarde.';
  end if;

  insert into public.partner_requests (requester_id, target_id)
  values (v_me, v_target) returning id into v_id;
  return v_id;
end $$;

create or replace function public.respond_partner_request(p_request_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  r public.partner_requests;
  h_req uuid;
  h_tgt uuid;
  v_h uuid;
begin
  select * into r from public.partner_requests where id = p_request_id for update;
  if r.id is null or r.target_id <> v_me then raise exception 'Pedido não encontrado'; end if;
  if r.status <> 'pending' then raise exception 'Esse pedido já foi respondido'; end if;

  if not p_accept then
    update public.partner_requests set status = 'declined', responded_at = now() where id = r.id;
    return;
  end if;

  select household_id into h_req from public.profiles where id = r.requester_id;
  select household_id into h_tgt from public.profiles where id = r.target_id;

  if h_req is not null and h_tgt is not null and h_req <> h_tgt then
    raise exception 'Quem pediu já participa de outro lar e precisa sair dele antes';
  end if;

  v_h := coalesce(h_tgt, h_req);
  if v_h is null then
    insert into public.households (owner_id) values (r.target_id) returning id into v_h;
  end if;

  if (select count(*) from public.profiles where household_id = v_h) >= 10 then
    raise exception 'O lar já tem o máximo de 10 membros';
  end if;

  update public.profiles set household_id = v_h where id in (r.requester_id, r.target_id);
  update public.partner_requests set status = 'accepted', responded_at = now() where id = r.id;

  perform private.notify(r.requester_id, 'partner_accepted', 'Pedido aceito',
    private.display_name(r.target_id) || ' aceitou: agora vocês estão no mesmo lar.',
    jsonb_build_object('household_id', v_h));
end $$;

create or replace function public.cancel_partner_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.partner_requests
     set status = 'cancelled', responded_at = now()
   where id = p_request_id and requester_id = (select auth.uid()) and status = 'pending';
  if not found then raise exception 'Pedido não encontrado'; end if;
end $$;

-- Sai do lar. Se o dono sair, outro membro vira dono; lar vazio é apagado.
create or replace function public.leave_household()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_h uuid;
begin
  select household_id into v_h from public.profiles where id = v_me;
  if v_h is null then return; end if;

  update public.profiles set household_id = null where id = v_me;

  if not exists (select 1 from public.profiles where household_id = v_h) then
    delete from public.households where id = v_h;
  elsif (select count(*) from public.profiles where household_id = v_h) = 1 then
    -- sobrou uma pessoa só: o lar deixa de existir
    update public.profiles set household_id = null where household_id = v_h;
    delete from public.households where id = v_h;
  else
    update public.households
       set owner_id = (select id from public.profiles where household_id = v_h order by created_at limit 1)
     where id = v_h and owner_id = v_me;
  end if;
end $$;

-- Dono remove um membro.
create or replace function public.remove_household_member(p_member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_h uuid;
begin
  select id into v_h from public.households where owner_id = v_me and id = private.my_household();
  if v_h is null then raise exception 'Só o dono do lar pode remover membros'; end if;
  if p_member = v_me then raise exception 'Use "sair do lar" para sair'; end if;

  update public.profiles set household_id = null where id = p_member and household_id = v_h;
  if not found then raise exception 'Membro não encontrado'; end if;

  if (select count(*) from public.profiles where household_id = v_h) = 1 then
    update public.profiles set household_id = null where household_id = v_h;
    delete from public.households where id = v_h;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema private from public, anon;
grant execute on function private.same_household(uuid), private.my_household() to authenticated;

revoke execute on function
  public.send_partner_request(text), public.respond_partner_request(uuid, boolean),
  public.cancel_partner_request(uuid), public.leave_household(),
  public.remove_household_member(uuid)
  from public, anon;
grant execute on function
  public.send_partner_request(text), public.respond_partner_request(uuid, boolean),
  public.cancel_partner_request(uuid), public.leave_household(),
  public.remove_household_member(uuid)
  to authenticated;

alter table public.households       enable row level security;
alter table public.profiles         enable row level security;
alter table public.partner_requests enable row level security;
alter table public.tasks            enable row level security;
alter table public.xp_events        enable row level security;
alter table public.notifications    enable row level security;

-- Lares
revoke insert, update, delete on public.households from authenticated;
grant update (name) on public.households to authenticated;
create policy "membros veem o lar" on public.households
  for select to authenticated using (id = (select private.my_household()));
create policy "membros renomeiam o lar" on public.households
  for update to authenticated
  using (id = (select private.my_household()))
  with check (id = (select private.my_household()));

-- Perfis
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, avatar) on public.profiles to authenticated;
create policy "ver perfis do lar e de pedidos" on public.profiles
  for select to authenticated using (
    id = (select auth.uid())
    or private.same_household(id)
    or exists (
      select 1 from public.partner_requests pr
      where pr.status = 'pending'
        and ((pr.requester_id = (select auth.uid()) and pr.target_id = profiles.id)
          or (pr.target_id = (select auth.uid()) and pr.requester_id = profiles.id))
    )
  );
create policy "editar o próprio perfil" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Pedidos de vínculo (escrita só via RPC)
revoke insert, update, delete on public.partner_requests from authenticated;
create policy "ver os próprios pedidos" on public.partner_requests
  for select to authenticated
  using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));

-- Tarefas
revoke update on public.tasks from authenticated;
grant update (title, description, category, points, due_date, due_time, status, assigned_to)
  on public.tasks to authenticated;
create policy "ver tarefas do lar" on public.tasks
  for select to authenticated using (
    created_by = (select auth.uid()) or assigned_to = (select auth.uid())
    or private.same_household(assigned_to) or private.same_household(created_by)
  );
create policy "criar tarefa para si ou para o lar" on public.tasks
  for insert to authenticated with check (
    created_by = (select auth.uid())
    and (assigned_to = (select auth.uid()) or private.same_household(assigned_to))
  );
create policy "autor ou responsável atualiza" on public.tasks
  for update to authenticated
  using (created_by = (select auth.uid()) or assigned_to = (select auth.uid()))
  with check (
    (created_by = (select auth.uid()) or assigned_to = (select auth.uid()))
    and (assigned_to = (select auth.uid()) or private.same_household(assigned_to))
  );
create policy "autor apaga" on public.tasks
  for delete to authenticated using (created_by = (select auth.uid()));

-- XP (somente leitura)
revoke insert, update, delete on public.xp_events from authenticated;
create policy "ver XP do lar" on public.xp_events
  for select to authenticated
  using (user_id = (select auth.uid()) or private.same_household(user_id));

-- Notificações
revoke insert, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "ver as próprias notificações" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "marcar como lida" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apagar as próprias notificações" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));
