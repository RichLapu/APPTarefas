# APPTarefas — Plano do projeto

App web (PWA) para um casal ou uma família dividir as tarefas domésticas da semana, com notificações e gamificação.

**Stack:** Next.js 16 (React 19, TypeScript, Tailwind) na Vercel · Supabase (Postgres, Auth, pg_cron) · Web Push.

## Decisões de arquitetura

| Tema | Decisão | Por quê |
|---|---|---|
| Login | Supabase Auth: e-mail/senha, Google e GitHub | Tudo nativo no Supabase, sem servidor extra |
| Vínculo | Cada conta tem um código único (ex.: `K7Q2-9XMA`). A pessoa digita o código de alguém do lar, o dono do código recebe o pedido e aceita, e quem pediu entra no lar | Atende "enviar código e o outro aceitar", evita vínculo sem consentimento e serve para casal ou família |
| Modelo de dados | "Lar" (`households`) com até 10 membros e um dono (quem criou), que pode remover membros | Funciona para casal, família ou república |
| Segurança | RLS em todas as tabelas: cada pessoa só vê dados do próprio lar | A chave pública fica no navegador; quem protege os dados é o banco |
| Pontos e conquistas | Calculados por gatilhos no banco | O usuário não consegue "se dar" pontos pelo navegador |
| Notificações | Fila na tabela `notifications` (preenchida por gatilhos) + envio por Web Push | Funciona no celular com o app instalado, sem custo |
| Cron | `pg_cron` do Supabase chamando uma rota da Vercel a cada poucos minutos | O cron da Vercel no plano gratuito roda só 1×/dia |
| Mobile | PWA: manifesto, ícones e botão "Adicionar à tela inicial" | Um único código para computador e celular |

## Fases

1. **Base** — banco (tabelas, RLS, gatilhos), login (3 formas), perfil com código, vínculo entre membros do lar, manifesto PWA.
2. **Tarefas** — criar/agendar para si ou para qualquer membro do lar, visão da semana, marcar como feita, categorias e pontos por tarefa.
3. **Notificações** — Web Push (permissão, service worker), cron de envio, lembrete de tarefas do dia e atrasadas.
4. **Gamificação** — XP, níveis, conquistas, sequência de dias (streak), placar semanal do lar.
5. **Perfil e avatar** — avatar simples (cor, emoji/rosto, acessórios desbloqueados por nível), estatísticas.
6. **LGPD e publicação** — página de privacidade, exportar/excluir conta, deploy na Vercel.
7. **Tarefas recorrentes** — regras semanais (dias da semana, a cada 1–4 semanas, início/fim opcionais) com rodízio entre os membros. O banco gera as tarefas das próximas 2 semanas ao criar/editar a regra e todo dia pelo `pg_cron`; editar refaz só as pendentes futuras, pausar/excluir remove as pendentes futuras e mantém o histórico.
8. **Resumo semanal** — domingo às 20h cada pessoa recebe o placar do lar e quantas tarefas concluiu/deixou pendentes.
9. **Pedido de troca** — quem vai fazer uma tarefa pendente pede a outra pessoa do lar ("pode fazer essa por mim?", com recado opcional); ao aceitar, a tarefa e os pontos passam para ela. Pedidos pendentes caem sozinhos se a tarefa for concluída ou mudar de responsável.
10. **Modo escuro** — tema automático/claro/escuro em Perfil → Aparência, salvo no aparelho e aplicado antes da página aparecer (sem piscar). Feito remapeando as cores do Tailwind em `globals.css`, sem `dark:` espalhado.

## Sugestões de melhoria (para decidir depois)

- ~~**Tarefas recorrentes**~~ e ~~**Rodízio automático**~~ — feitos na fase 7.
- **Perfil infantil**: tarefas mais simples e prêmios aprovados pelos pais.
- ~~**Recompensas personalizadas**~~ — feito na fase 4 (Prêmios do lar).
- ~~**Placar semanal** com resumo no domingo por notificação~~ — feito na fase 8 (domingo, 20h).
- ~~**Pedido de troca**~~ — feito na fase 9.
- **Foto de comprovação** opcional ao concluir (Supabase Storage).
- ~~**Modo escuro** e tema por usuário~~ — feito na fase 10.
- **Lista de compras** compartilhada (reaproveita quase todo o modelo de tarefas).
