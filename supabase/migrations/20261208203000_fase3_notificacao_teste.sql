create or replace function public.send_test_notification()
returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := (select auth.uid());
begin
  if v_me is null then raise exception 'Não autenticado'; end if;
  if (select count(*) from public.notifications where user_id = v_me and type = 'test'
       and created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'Calma! Espere alguns minutos para testar de novo.';
  end if;
  perform private.notify(v_me, 'test', 'Teste do APPTarefas 🔔',
    'Se você está vendo isto, as notificações estão funcionando.', jsonb_build_object('url', '/notificacoes'));
end $$;
revoke execute on function public.send_test_notification() from public, anon;
grant execute on function public.send_test_notification() to authenticated;
