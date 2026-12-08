-- Avisa o app em tempo real quando alguém do lar cria/conclui tarefas (RLS continua valendo).
alter publication supabase_realtime add table public.tasks;
create index if not exists tasks_status_due_idx on public.tasks(status, due_date);
