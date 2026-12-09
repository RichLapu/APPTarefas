import { notFound } from "next/navigation";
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
          <div className="flex items-center gap-2"><BotaoTema /><span className="flex size-9 items-center justify-center text-xl">🔔</span><Avatar perfil={ana} tamanho={36} /></div>
        </div>
        <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2.5 text-sm font-medium md:flex">
          <a className="nav-topo" aria-current="page">Semana</a><a className="nav-topo">Nova tarefa</a><a className="nav-topo">Compras</a><a className="nav-topo">Conquistas</a><a className="nav-topo">Perfil</a>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 p-4">
        <section className="card space-y-4">
          <div className="flex items-center gap-4">
            <Avatar perfil={ana} tamanho={52} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Olá, Ana!</h1>
              <p className="text-sm text-slate-500">quarta-feira, 9 de dezembro</p>
            </div>
          </div>
          <a href="#" className="block rounded-2xl border border-slate-100 bg-slate-50/70 p-4 transition hover:bg-slate-50">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-amber-100 text-sm">⭐</span>
                <span className="text-sm font-bold uppercase tracking-wide">Nível 4</span>
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">70 / 200 XP</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="barra-xp" style={{ width: "35%" }} /></div>
          </a>
        </section>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[["🎯", "Semana", "60%", "bg-blue-50 text-blue-600"], ["🔥", "Sequência", "3 dias", "bg-orange-50 text-orange-600"], ["🪙", "Moedas", "30", "bg-amber-50"]].map(([i, n, v, c]) => (
            <a href="#" key={n} className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:p-4">
              <span className={`icone-tile ${c}`}>{i}</span>
              <span><span className="block text-xs text-slate-500">{n}</span><span className="block text-lg font-bold sm:text-xl">{v}</span></span>
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2 text-sm">
          <a className="chip bg-slate-900 text-(--fundo)">Todas</a>
          <a className="chip bg-white text-slate-600 ring-1 ring-slate-200">Minhas</a>
          <a className="chip ml-auto bg-white text-slate-600 ring-1 ring-slate-200">🔁 Recorrentes</a>
        </div>

        <section className="card space-y-3 !p-4 ring-2 ring-blue-200 sm:!p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-blue-600">Hoje <span className="font-normal text-slate-400">· 09/12</span></h2>
            <span className="chip !min-h-0 !py-0.5 !text-xs text-blue-600 ring-1 ring-blue-100">+ adicionar</span>
          </div>
          <ul className="space-y-2">
            <TarefaItem tarefa={t("1", "Lavar a louça do jantar", { due_time: "20:00:00", category: "cozinha" })} responsaveis={[ana]} podeConcluir={false} />
            <TarefaItem tarefa={t("2", "Arrumar o quarto", { co_assignees: ["b"], points: 20 })} responsaveis={[ana, bia]} podeConcluir={false} />
            <TarefaItem tarefa={t("3", "Regar as plantas", { status: "done" })} responsaveis={[bia]} podeConcluir={false} />
          </ul>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Formulário</h2>
          <label className="block"><span className="text-sm font-medium">O que precisa ser feito?</span><input className="input" placeholder="Ex.: Lavar a louça do jantar" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0"><span className="text-sm font-medium">Dia</span><input type="date" className="input" defaultValue="2026-12-09" /></label>
            <label className="block min-w-0"><span className="text-sm font-medium">Horário</span><input type="time" className="input" /></label>
          </div>
          <div className="flex gap-2"><button className="btn-secundario flex-1">Cancelar</button><button className="btn-primario flex-1">Criar tarefa</button></div>
          <p className="rotulo">Rótulo de seção</p>
        </section>
      </main>
      <Rodape className="pb-24 md:pb-6" />
      <NavBaixo />
    </div>
  );
}
