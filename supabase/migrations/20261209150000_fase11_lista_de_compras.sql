-- =====================================================================
-- Fase 11: lista de compras compartilhada pelo lar.
--
-- Cada item pertence ao lar de quem o criou (ou só à pessoa, se ela
-- ainda não tem lar). Qualquer membro do lar vê, marca, edita e apaga.
-- Se o autor sair do lar ou excluir a conta, o item fica com o lar.
-- =====================================================================

create table public.shopping_items (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid references public.households(id) on delete cascade,
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  name          text not null check (char_length(name) between 1 and 80),
  quantity      text check (char_length(quantity) <= 30),
  checked       boolean not null default false,
  checked_by    uuid references public.profiles(id) on delete set null,
  checked_at    timestamptz,
  created_at    timestamptz not null default now(),
  -- sem lar, o item precisa ter dono
  check (household_id is not null or created_by is not null)
);
create index shopping_items_household_idx on public.shopping_items(household_id, checked);
create index shopping_items_created_by_idx on public.shopping_items(created_by);

-- Quem pode mexer no item: o autor ou alguém do mesmo lar.
create or replace function private.can_use_shopping_item(p_household uuid, p_created_by uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (p_household is not null and p_household = private.my_household())
      or (p_household is null and p_created_by = (select auth.uid()));
$$;

-- Garante dono/lar no insert e registra quem marcou como comprado.
create or replace function private.shopping_items_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.household_id := private.my_household();
  end if;
  if new.checked and (tg_op = 'INSERT' or not old.checked) then
    new.checked_by := (select auth.uid());
    new.checked_at := now();
  elsif not new.checked then
    new.checked_by := null;
    new.checked_at := null;
  end if;
  return new;
end $$;

create trigger shopping_items_guard
  before insert or update on public.shopping_items
  for each row execute function private.shopping_items_guard();

revoke all on function private.can_use_shopping_item(uuid, uuid) from public, anon;
grant execute on function private.can_use_shopping_item(uuid, uuid) to authenticated;
revoke all on function private.shopping_items_guard() from public, anon, authenticated;

alter table public.shopping_items enable row level security;
revoke all on public.shopping_items from anon;
revoke insert, update on public.shopping_items from authenticated;
grant insert (name, quantity) on public.shopping_items to authenticated;
grant update (name, quantity, checked) on public.shopping_items to authenticated;

create policy "ver compras do lar" on public.shopping_items
  for select to authenticated using (private.can_use_shopping_item(household_id, created_by));
create policy "adicionar compra" on public.shopping_items
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "editar compra do lar" on public.shopping_items
  for update to authenticated
  using (private.can_use_shopping_item(household_id, created_by))
  with check (private.can_use_shopping_item(household_id, created_by));
create policy "apagar compra do lar" on public.shopping_items
  for delete to authenticated using (private.can_use_shopping_item(household_id, created_by));

alter publication supabase_realtime add table public.shopping_items;

-- LGPD: inclui os itens que a pessoa adicionou na exportação de dados.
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
