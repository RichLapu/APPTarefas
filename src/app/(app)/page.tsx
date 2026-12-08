import { Moeda } from "@/components/moeda";
import Link from "next/link";
import { getEu, getMembros, xpDoNivel } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { TarefaItem } from "@/components/tarefa-item";
import { sequenciaAtual, tituloDoNivel } from "@/lib/gamificacao";
import {
  CAMPOS_TAREFA,
  dataCurta,
  dataLonga,
  ehDataValida,
  hoje as obterHoje,
  inicioDaSemana,
  nomeDoDia,
  dataPorExtenso,
  responsaveisDe,
  somarDias,
  type Tarefa,
} from "@/lib/tarefas";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const { supabase, perfil } = await getEu();
  const membros = await getMembros();
  const params = await searchParams;
  const hoje = await obterHoje();

  const semana = inicioDaSemana(ehDataValida(params.semana) ? params.semana : hoje);
  const fim = somarDias(semana, 6);
  const soMinhas = params.quem === "eu";
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(semana, i));
  const ids = membros.map((m) => m.id);

  let consultaSemana = supabase
    .from("tasks")
    .select(CAMPOS_TAREFA)
    .gte("due_date", semana)
    .lte("due_date", fim)
    .neq("status", "cancelled")
    .overlaps("assignees", ids)
    .order("due_time", { ascending: true, nullsFirst: false })
    .order("created_at");
  let consultaAtrasadas = supabase
    .from("tasks")
    .select(CAMPOS_TAREFA)
    .eq("status", "pending")
    .lt("due_date", hoje)
    .overlaps("assignees", ids)
    .order("due_date")
    .limit(20);
  if (soMinhas) {
    consultaSemana = consultaSemana.contains("assignees", [perfil.id]);
    consultaAtrasadas = consultaAtrasadas.contains("assignees", [perfil.id]);
  }

  const [{ data: tarefas }, { data: atrasadas }, { data: trocas }] = await Promise.all([
    consultaSemana.returns<Tarefa[]>(),
    consultaAtrasadas.returns<Tarefa[]>(),
    supabase
      .from("task_swap_requests")
      .select("id, requester_id, task:tasks(id, title, due_date)")
      .eq("target_id", perfil.id)
      .eq("status", "pending")
      .order("created_at")
      .returns<{ id: string; requester_id: string; task: { id: string; title: string; due_date: string } | null }[]>(),
  ]);

  const membro = (id: string) => membros.find((m) => m.id === id);
  const podeConcluir = (t: Tarefa) => t.created_by === perfil.id || responsaveisDe(t).includes(perfil.id);
  const membrosDe = (t: Tarefa) => responsaveisDe(t).map(membro).filter((m) => m !== undefined);
  const lista = tarefas ?? [];
  const feitas = lista.filter((t) => t.status === "done");
  const pontosPorMembro = membros
    .map((m) => ({ m, pts: feitas.filter((t) => responsaveisDe(t).includes(m.id)).reduce((s, t) => s + t.points, 0) }))
    .sort((a, b) => b.pts - a.pts);

  const inicioNivel = xpDoNivel(perfil.level);
  const proximo = xpDoNivel(perfil.level + 1);
  const progresso = Math.round(((perfil.xp - inicioNivel) / (proximo - inicioNivel)) * 100);
  const link = (q: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const s = q.semana ?? semana;
    if (s !== inicioDaSemana(hoje)) sp.set("semana", s);
    const quem = "quem" in q ? q.quem : soMinhas ? "eu" : undefined;
    if (quem) sp.set("quem", quem);
    const str = sp.toString();
    return str ? `/?${str}` : "/";
  };

  return (
    <>
      <section className="card space-y-4">
        <div className="flex items-center gap-4">
          <Link href="/perfil/avatar" aria-label="Editar avatar"><Avatar perfil={perfil} tamanho={52} /></Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Olá, {perfil.display_name.split(" ")[0]}!</h1>
            <p className="text-sm text-slate-500">{dataPorExtenso(hoje)}</p>
          </div>
        </div>
        <Link href="/conquistas" className="block rounded-2xl border border-slate-100 bg-slate-50/70 p-4 transition hover:bg-slate-50">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-amber-100 text-sm">⭐</span>
              <span className="text-sm font-bold uppercase tracking-wide">Nível {perfil.level}</span>
              <span className="hidden text-xs text-slate-500 sm:inline">· {tituloDoNivel(perfil.level)}</span>
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
              {perfil.xp - inicioNivel} / {proximo - inicioNivel} XP
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div className="barra-xp" style={{ width: `${Math.max(progresso, 3)}%` }} />
          </div>
        </Link>
      </section>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:p-4">
          <span className="icone-tile bg-blue-50 text-blue-600">🎯</span>
          <span>
            <span className="block text-xs text-slate-500">Semana</span>
            <span className="block text-lg font-bold sm:text-xl">{lista.length ? Math.round((feitas.length / lista.length) * 100) : 0}%</span>
          </span>
        </div>
        <Link href="/conquistas" className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:p-4">
          <span className="icone-tile bg-orange-50 text-orange-600">🔥</span>
          <span>
            <span className="block text-xs text-slate-500">Sequência</span>
            <span className="block text-lg font-bold sm:text-xl">
              {sequenciaAtual(perfil, hoje)} {sequenciaAtual(perfil, hoje) === 1 ? "dia" : "dias"}
            </span>
          </span>
        </Link>
        <Link href="/premios" className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:p-4">
          <span className="icone-tile bg-amber-50"><Moeda className="text-2xl" /></span>
          <span>
            <span className="block text-xs text-slate-500">Moedas</span>
            <span className="block text-lg font-bold sm:text-xl">{perfil.coins}</span>
          </span>
        </Link>
      </div>

      {!perfil.household_id && (
        <section className="card border-l-4 border-blue-500">
          <h2 className="font-semibold">Monte o seu lar</h2>
          <p className="mt-1 text-sm text-slate-600">
            Por enquanto você só cria tarefas para você. Conecte-se com quem mora com você para dividir.
          </p>
          <Link href="/perfil" className="btn-primario mt-3">Conectar agora</Link>
        </section>
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href={link({ semana: somarDias(semana, -7) })} className="btn-secundario px-3 py-1.5" aria-label="Semana anterior">‹</Link>
        <div className="text-center">
          <div className="font-semibold">{dataLonga(semana)} – {dataLonga(fim)}</div>
          {semana !== inicioDaSemana(hoje) && (
            <Link href={link({ semana: inicioDaSemana(hoje) })} className="text-xs text-blue-600">voltar para hoje</Link>
          )}
        </div>
        <Link href={link({ semana: somarDias(semana, 7) })} className="btn-secundario px-3 py-1.5" aria-label="Próxima semana">›</Link>
      </div>

      <div className="flex items-center gap-2 text-sm">
        {membros.length > 1 && (
          <>
          <Link href={link({ quem: undefined })} className={`chip ${!soMinhas ? "bg-blue-600 text-white shadow-md shadow-blue-600/20" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>Todas</Link>
          <Link href={link({ quem: "eu" })} className={`chip ${soMinhas ? "bg-blue-600 text-white shadow-md shadow-blue-600/20" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>Minhas</Link>
          </>
        )}
        <Link href="/tarefas/recorrentes" className="chip ml-auto bg-white text-slate-600 ring-1 ring-slate-200 hover:text-blue-600">🔁 Recorrentes</Link>
      </div>

      {(trocas?.length ?? 0) > 0 && (
        <section className="card space-y-2 !p-4 ring-2 ring-amber-200 sm:!p-5">
          <h2 className="text-sm font-semibold text-amber-700">🤝 Pedidos de troca para você</h2>
          <ul className="space-y-1">
            {trocas!.filter((t) => t.task).map((t) => (
              <li key={t.id}>
                <Link href={`/tarefas/${t.task!.id}`} className="flex items-center gap-2 rounded-xl p-2 text-sm hover:bg-amber-50">
                  {membro(t.requester_id) && <Avatar perfil={membro(t.requester_id)!} tamanho={24} />}
                  <span className="flex-1">
                    <strong>{membro(t.requester_id)?.display_name.split(" ")[0] ?? "Alguém"}</strong> pediu: {t.task!.title}
                    <span className="text-slate-400"> · {dataCurta(t.task!.due_date)}</span>
                  </span>
                  <span className="text-amber-700">Responder ›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(atrasadas?.length ?? 0) > 0 && (
        <section className="card space-y-3 !p-4 ring-red-100 sm:!p-5">
          <h2 className="text-sm font-semibold text-red-600">⚠️ Atrasadas ({atrasadas!.length})</h2>
          <ul className="space-y-2">
            {atrasadas!.map((t) => (
              <TarefaItem key={t.id} tarefa={t} responsaveis={membrosDe(t)} podeConcluir={podeConcluir(t)} atrasada />
            ))}
          </ul>
        </section>
      )}

      {dias.map((dia) => {
        const doDia = lista.filter((t) => t.due_date === dia);
        const ehHoje = dia === hoje;
        const passado = dia < hoje;
        return (
          <section
            key={dia}
            className={`card space-y-3 !p-4 sm:!p-5 ${ehHoje ? "ring-2 ring-blue-200" : ""} ${passado ? "!bg-slate-50 !shadow-none" : ""}`}
          >
            <div className="flex items-center justify-between">
              <h2 className={`text-sm font-semibold ${ehHoje ? "text-blue-600" : passado ? "text-slate-400" : ""}`}>
                {ehHoje ? "Hoje" : nomeDoDia(dia)} <span className="font-normal text-slate-400">· {dataCurta(dia)}</span>
              </h2>
              {!passado && (
                <Link href={`/tarefas/nova?data=${dia}`} className="chip !py-0.5 !text-xs text-blue-600 ring-1 ring-blue-100 hover:bg-blue-50">+ adicionar</Link>
              )}
            </div>
            {doDia.length > 0 ? (
              <ul className="space-y-2">
                {doDia.map((t) => (
                  <TarefaItem key={t.id} tarefa={t} responsaveis={membros.length > 1 ? membrosDe(t) : []} podeConcluir={podeConcluir(t)} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">{ehHoje ? "Nada para hoje 🎉" : "Sem tarefas"}</p>
            )}
          </section>
        );
      })}

      {membros.length > 1 && (
        <section className="card space-y-2">
          <h2 className="font-semibold">🏆 Placar da semana</h2>
          {pontosPorMembro.map(({ m, pts }, i) => (
            <div key={m.id} className="flex items-center gap-3 text-sm">
              <span className="w-5 text-center">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar perfil={m} tamanho={28} />
              <span className="flex-1">{m.display_name}</span>
              <span className="font-semibold">{pts} XP</span>
            </div>
          ))}
        </section>
      )}

      <Link
        href={`/tarefas/nova${hoje >= semana && hoje <= fim ? "" : `?data=${semana}`}`}
        className="fixed bottom-20 right-4 z-10 flex size-14 items-center justify-center rounded-full bg-blue-600 text-3xl text-white shadow-lg hover:bg-blue-700 md:bottom-8 md:right-8"
        aria-label="Nova tarefa"
      >
        +
      </Link>
    </>
  );
}
