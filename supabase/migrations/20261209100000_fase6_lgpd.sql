-- Fase 6: direitos do titular (LGPD) — exportar e excluir a própria conta.

-- 1) A trava das tarefas concluídas preservava completed_by mesmo quando o
--    ON DELETE SET NULL da exclusão de conta tentava limpá-lo, o que quebraria
--    a FK. Usuários não têm UPDATE em completed_by, então só a cascata o zera.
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

-- 2) Exportação: tudo o que o app guarda sobre a pessoa, em JSON.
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

revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- 3) Exclusão definitiva: sai do lar (repassando a posse ou desfazendo o lar)
--    e apaga o usuário; o resto vai junto pelas FKs ON DELETE CASCADE.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Não autenticado'; end if;

  perform public.leave_household();
  delete from auth.users where id = v_me;
end $$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
