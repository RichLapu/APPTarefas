-- Fase 8: resumo semanal do placar, enviado domingo às 20h (Brasília).
-- Cada pessoa recebe o placar do lar (ou só o próprio resultado, se não
-- tiver lar) com as tarefas concluídas de segunda a domingo.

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
             where t.assigned_to = p.id and t.status = 'done'
               and t.due_date between v_inicio and v_hoje) as feitas,
           (select count(*) from public.tasks t
             where t.assigned_to = p.id and t.status = 'pending'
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
                  on t.assigned_to = m.id and t.status = 'done'
                 and t.due_date between v_inicio and v_hoje
               where m.household_id = r.household_id
               group by m.id, m.display_name) s;
      -- lar sem nenhuma tarefa na semana: não incomoda
      if not exists (select 1 from public.tasks t join public.profiles m on m.id = t.assigned_to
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

revoke all on function private.queue_weekly_summary() from public, anon, authenticated;

-- Domingo 23:00 UTC = 20:00 em Brasília.
select cron.schedule('resumo-semanal', '0 23 * * 0', 'select private.queue_weekly_summary()');
