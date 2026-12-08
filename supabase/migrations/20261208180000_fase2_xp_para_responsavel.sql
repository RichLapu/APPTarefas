-- O XP de uma tarefa vai sempre para o responsável (assigned_to), mesmo que
-- quem criou marque como feita. Enquanto concluída, o responsável fica congelado.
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
    new.completed_by := old.completed_by;
    new.points := old.points;
    new.assigned_to := old.assigned_to;
  end if;

  new.updated_at := now();
  return new;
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
    end if;
    return new;
  end if;

  if new.status = 'done' and old.status <> 'done' then
    perform private.add_xp(new.assigned_to, new.points, 'task_done', new.id);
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

revoke all on function private.tasks_guard(), private.tasks_after_change() from public, anon;
