import { notFound } from "next/navigation";
import { Bell } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BotaoTema } from "@/components/escolher-tema";
import { NavBaixo } from "@/components/navegacao";
import { Rodape } from "@/components/rodape";
import { TarefaItem } from "@/components/tarefa-item";
import type { Membro } from "@/lib/dados";
import type { Tarefa } from "@/lib/tarefas";

// Prévia do visual com dados de exemplo, para conferir telas sem login.
// Só existe em desenvolvimento (o proxy também só libera /visual lá).
export default function Visual() {
  if (process.env.NODE_ENV !== "development") notFound();

  const ana: Membro = { id: "a", display_name: "Ana", avatar: { emoji: "😎", color: "#fde68a" }, level: 4, xp: 520 };
  const bia: Membro = { ...ana, id: "b", display_name: "Bia", avatar: { emoji: "🥳", color: "#bfdbfe" } };
  const t = (id: string, title: string, extra: Partial<Tarefa> = {}): Tarefa => ({
    id, title, created_by: "a", assigned_to: "a", co_assignees: [], description: null, category: "limpeza",
    points: 10, due_date: "2026-12-09", due_time: null, status: "pending", completed_at: null, completed_by: null, recurring_id: null, ...extra,
  });

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-(--linha) bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG pequeno e estático */}
            <img src="/icons/icon.svg" alt="" width={32} height={32} className="size-8 rounded-[10px]" />
            Nossas Tarefas
          </span>
          <div className="flex items-center gap-2"><BotaoTema /><span className="flex size-9 items-center justify-center text-slate-600"><Bell size={19} strokeWidth={1.75} /></span><Avatar perfil={ana} tamanho={36} /></div>
        </div>
        <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2.5 text-sm font-medium md:flex">
          <a className="nav-topo" aria-current="page">Semana</a><a className="nav-topo">Nova tarefa</a><a className="nav-topo">Compras</a><a className="nav-topo">Conquistas</a><a className="nav-topo">Perfil</a>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 p-4">
        <section className="flex items-start justify-between gap-4 pt-2">
          <div className="min-w-0">
            <p className="text-sm text-slate-500">Quarta-feira, 9 de dezembro</p>
            <h1 className="mt-1 text-[2rem] font-semibold leading-tight tracking-tight">Olá, Ana</h1>
          </div>
          <Avatar perfil={ana} tamanho={52} />
        </section>

        <a href="#" className="card block !p-4 sm:!p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm"><span className="font-semibold">Nível 4</span><span className="text-slate-500"> · Organizada</span></span>
            <span className="text-xs text-slate-500"><span className="font-medium text-slate-900">70</span> / 200 XP</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="barra-xp" style={{ width: "35%" }} /></div>
          <div className="mt-4 grid grid-cols-3 divide-x divide-(--linha) border-t border-(--linha) pt-4 text-center">
            {[["Semana", "60%"], ["Sequência", "3 dias"], ["Moedas", "30"]].map(([n, v]) => (
              <span key={n}><span className="block text-xs text-slate-500">{n}</span><span className="mt-1 block text-xl font-semibold tracking-tight">{v}</span></span>
            ))}
          </div>
        </a>

        <section className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <a className="botao-icone">‹</a>
            <div className="min-w-32 text-center"><div className="text-[15px] font-semibold tracking-tight">7 dez – 13 dez</div><div className="text-xs text-slate-500">Esta semana</div></div>
            <a className="botao-icone">›</a>
          </div>
          <nav className="segmentos"><a aria-current="page">Todas</a><a>Minhas</a></nav>
        </section>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-baseline gap-2 text-sm"><span className="size-2 self-center rounded-full bg-blue-600" /><span className="font-semibold text-blue-600">Hoje</span><span className="text-slate-400">09/12</span><span className="text-xs text-slate-400">· 1/3</span></h2>
            <span className="text-xs font-medium text-slate-500">+ Adicionar</span>
          </div>
          <ul className="lista !border-blue-200">
            <TarefaItem tarefa={t("1", "Lavar a louça do jantar", { due_time: "20:00:00", category: "cozinha" })} responsaveis={[ana]} podeConcluir={false} />
            <TarefaItem tarefa={t("2", "Arrumar o quarto", { co_assignees: ["b"], points: 20 })} responsaveis={[ana, bia]} podeConcluir={false} />
            <TarefaItem tarefa={t("3", "Regar as plantas", { status: "done", category: "jardim", recurring_id: "r" })} responsaveis={[bia]} podeConcluir={false} />
          </ul>
        </section>
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1"><h2 className="flex items-baseline gap-2 text-sm"><span className="font-semibold">Quinta-feira</span><span className="text-slate-400">10/12</span></h2></div>
          <p className="rounded-[1.5rem] border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-400">Sem tarefas</p>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Formulário</h2>
          <label className="block"><span className="text-sm font-medium">O que precisa ser feito?</span><input className="input" placeholder="Ex.: Lavar a louça do jantar" /></label>
          <div className="flex gap-2"><button className="btn-secundario flex-1">Cancelar</button><button className="btn-primario flex-1">Criar tarefa</button></div>
        </section>
      </main>
      <Rodape className="pb-24 md:pb-6" />
      <NavBaixo />
    </div>
  );
}
