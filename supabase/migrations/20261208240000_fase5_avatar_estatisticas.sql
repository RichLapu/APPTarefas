-- =====================================================================
-- Fase 5: avatar personalizável (itens liberados por nível, validados no banco)
-- e estatísticas pessoais.
-- =====================================================================

-- Nível mínimo de cada acessório/moldura (espelhado em src/lib/avatar.ts).
create or replace function private.avatar_item_level(p_kind text, p_code text)
returns integer language sql immutable set search_path = '' as $$
  select case p_kind
    when 'accessory' then case p_code
      when 'laco' then 2 when 'bone' then 3 when 'oculos' then 4 when 'fone' then 5
      when 'cartola' then 6 when 'flor' then 7 when 'estrela' then 8 when 'coroa' then 10
      when 'chama' then 12 when 'diamante' then 15 end
    when 'frame' then case p_code
      when 'bronze' then 3 when 'prata' then 6 when 'ouro' then 9 when 'arco_iris' then 13 end
  end;
$$;

create or replace function private.validate_avatar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  a jsonb := coalesce(new.avatar, '{}'::jsonb);
  k text;
  v_req int;
begin
  if new.avatar is not distinct from old.avatar then return new; end if;

  for k in select jsonb_object_keys(a) loop
    if k not in ('emoji', 'color', 'accessory', 'frame', 'photo_url', 'use_photo') then
      raise exception 'Campo de avatar inválido: %', k;
    end if;
  end loop;

  if a ? 'color' and (a->>'color') !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'Cor inválida';
  end if;
  if a ? 'emoji' and char_length(a->>'emoji') > 8 then
    raise exception 'Rosto inválido';
  end if;
  if a ? 'use_photo' and jsonb_typeof(a->'use_photo') <> 'boolean' then
    raise exception 'Valor inválido para foto';
  end if;

  if a ? 'accessory' then
    v_req := private.avatar_item_level('accessory', a->>'accessory');
    if v_req is null then raise exception 'Acessório inválido'; end if;
    if new.level < v_req then raise exception 'Esse acessório libera no nível %', v_req; end if;
  end if;
  if a ? 'frame' then
    v_req := private.avatar_item_level('frame', a->>'frame');
    if v_req is null then raise exception 'Moldura inválida'; end if;
    if new.level < v_req then raise exception 'Essa moldura libera no nível %', v_req; end if;
  end if;

  -- A foto vem só do login (Google/GitHub): não aceita URL enviada pelo navegador.
  a := a - 'photo_url';
  if old.avatar ? 'photo_url' then
    a := a || jsonb_build_object('photo_url', old.avatar->'photo_url');
  end if;
  new.avatar := a;
  return new;
end $$;
revoke all on function private.validate_avatar(), private.avatar_item_level(text, text) from public, anon, authenticated;

create trigger profiles_validate_avatar before update of avatar on public.profiles
  for each row execute function private.validate_avatar();

-- Estatísticas de quem está logado.
create or replace function public.my_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  with eu as (select (select auth.uid()) as id),
  feitas as (
    select t.*, (t.completed_at at time zone 'America/Sao_Paulo') as quando
    from public.tasks t, eu where t.assigned_to = eu.id and t.status = 'done' and t.completed_at is not null
  )
  select jsonb_build_object(
    'total', (select count(*) from feitas),
    'ultimos_30', (select count(*) from feitas where quando >= (now() at time zone 'America/Sao_Paulo') - interval '30 days'),
    'no_prazo', (select count(*) from feitas where quando::date <= due_date),
    'xp_tarefas', (select coalesce(sum(points), 0) from feitas),
    'pedidas_por_outros', (select count(*) from feitas, eu where created_by <> eu.id),
    'agendadas_para_outros', (select count(*) from public.tasks t, eu where t.created_by = eu.id and t.assigned_to <> eu.id),
    'pendentes', (select count(*) from public.tasks t, eu where t.assigned_to = eu.id and t.status = 'pending'),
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
revoke execute on function public.my_stats() from public, anon;
grant execute on function public.my_stats() to authenticated;
