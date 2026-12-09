import { Moeda } from "@/components/moeda";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleAlert, Flame, Handshake, House, Plus, Repeat2, Target, Trophy } from "lucide-react";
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

  const sequencia = sequenciaAtual(perfil, hoje);
  const pctSemana = lista.length ? Math.round((feitas.length / lista.length) * 100) : 0;
  const primeiroNome = perfil.display_name.split(" ")[0];

  return (
    <>
      {/* Cabeçalho tipográfico: sem card, o nome e o nível respiram */}
      <section className="flex items-start justify-between gap-4 pt-2">
        <div className="min-w-0">
          <p className="text-sm text-slate-500 first-letter:uppercase">{dataPorExtenso(hoje)}</p>
          <h1 className="mt-1 text-[2rem] font-semibold leading-tight tracking-tight">Olá, {primeiroNome}</h1>
        </div>
        <Link href="/perfil/avatar" aria-label="Editar avatar" className="shrink-0 rounded-full transition hover:scale-105">
          <Avatar perfil={perfil} tamanho={52} />
        </Link>
      </section>

      <Link href="/conquistas" className="card block !p-4 sm:!p-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm">
            <span className="font-semibold">Nível {perfil.level}</span>
            <span className="text-slate-500"> · {tituloDoNivel(perfil.level)}</span>
          </span>
          <span className="text-xs text-slate-500">
            <span className="font-medium text-slate-900">{perfil.xp - inicioNivel}</span> / {proximo - inicioNivel} XP
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="barra-xp" style={{ width: `${Math.max(progresso, 3)}%` }} />
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-(--linha) border-t border-(--linha) pt-4 text-center">
          <span>
            <span className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><Target size={13} strokeWidth={2} aria-hidden />Semana</span>
            <span className="mt-1 block text-xl font-semibold tracking-tight">{pctSemana}%</span>
          </span>
          <span>
            <span className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><Flame size={13} strokeWidth={2} className="text-orange-600" aria-hidden />Sequência</span>
            <span className="mt-1 block text-xl font-semibold tracking-tight">{sequencia} {sequencia === 1 ? "dia" : "dias"}</span>
          </span>
          <span>
            <span className="flex items-center justify-center gap-1.5 text-xs text-slate-500"><Moeda className="text-[13px]" />Moedas</span>
            <span className="mt-1 block text-xl font-semibold tracking-tight">{perfil.coins}</span>
          </span>
        </div>
      </Link>

      {!perfil.household_id && (
        <section className="card flex items-center gap-4 !p-4 sm:!p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600"><House size={19} strokeWidth={1.75} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Monte o seu lar</h2>
            <p className="text-sm text-slate-500">Conecte-se com quem mora com você para dividir as tarefas.</p>
          </div>
          <Link href="/perfil" className="btn-primario shrink-0 !px-4">Conectar</Link>
        </section>
      )}

      {(trocas?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 px-1 text-sm font-semibold text-amber-700"><Handshake size={16} strokeWidth={2} aria-hidden />Pedidos de troca para você</h2>
          <ul className="lista">
            {trocas!.filter((t) => t.task).map((t) => (
              <li key={t.id}>
                <Link href={`/tarefas/${t.task!.id}`} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                  {membro(t.requester_id) && <Avatar perfil={membro(t.requester_id)!} tamanho={26} />}
                  <span className="min-w-0 flex-1">
                    <strong className="font-semibold">{membro(t.requester_id)?.display_name.split(" ")[0] ?? "Alguém"}</strong> pediu: {t.task!.title}
                    <span className="text-slate-400"> · {dataCurta(t.task!.due_date)}</span>
                  </span>
                  <ChevronRight size={18} strokeWidth={1.75} className="text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Semana e filtro; scroll={false} mantém a posição da página */}
      <section className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <Link href={link({ semana: somarDias(semana, -7) })} scroll={false} className="botao-icone" aria-label="Semana anterior">
            <ChevronLeft size={18} strokeWidth={1.75} />
          </Link>
          <div className="min-w-32 text-center">
            <div className="text-[15px] font-semibold tracking-tight">{dataLonga(semana)} – {dataLonga(fim)}</div>
            {semana !== inicioDaSemana(hoje) ? (
              <Link href={link({ semana: inicioDaSemana(hoje) })} scroll={false} className="text-xs font-medium text-blue-600 hover:underline">Voltar para hoje</Link>
            ) : (
              <div className="text-xs text-slate-500">Esta semana</div>
            )}
          </div>
          <Link href={link({ semana: somarDias(semana, 7) })} scroll={false} className="botao-icone" aria-label="Próxima semana">
            <ChevronRight size={18} strokeWidth={1.75} />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {membros.length > 1 && (
            <nav className="segmentos" aria-label="Filtrar tarefas">
              <Link href={link({ quem: undefined })} scroll={false} aria-current={!soMinhas ? "page" : undefined}>Todas</Link>
              <Link href={link({ quem: "eu" })} scroll={false} aria-current={soMinhas ? "page" : undefined}>Minhas</Link>
            </nav>
          )}
          <Link href="/tarefas/recorrentes" className="botao-icone" aria-label="Tarefas recorrentes" title="Tarefas recorrentes">
            <Repeat2 size={18} strokeWidth={1.75} />
          </Link>
        </div>
      </section>

      {(atrasadas?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 px-1 text-sm font-semibold text-red-600">
            <CircleAlert size={16} strokeWidth={2} aria-hidden />Atrasadas <span className="font-normal text-slate-400">{atrasadas!.length}</span>
          </h2>
          <ul className="lista">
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
        const feitasDia = doDia.filter((t) => t.status === "done").length;
        return (
          <section key={dia} className={`space-y-2 ${passado && !doDia.length ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between px-1">
              <h2 className="flex items-baseline gap-2 text-sm">
                {ehHoje && <span className="size-2 self-center rounded-full bg-blue-600" aria-hidden />}
                <span className={`font-semibold first-letter:uppercase ${ehHoje ? "text-blue-600" : passado ? "text-slate-500" : ""}`}>
                  {ehHoje ? "Hoje" : nomeDoDia(dia)}
                </span>
                <span className="text-slate-400">{dataCurta(dia)}</span>
                {doDia.length > 0 && <span className="text-xs text-slate-400">· {feitasDia}/{doDia.length}</span>}
              </h2>
              {!passado && (
                <Link
                  href={`/tarefas/nova?data=${dia}`}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-slate-500 transition hover:bg-white hover:text-slate-900"
                  aria-label={`Adicionar tarefa em ${ehHoje ? "hoje" : nomeDoDia(dia)}`}
                >
                  <Plus size={14} strokeWidth={2} aria-hidden />Adicionar
                </Link>
              )}
            </div>
            {doDia.length > 0 ? (
              <ul className={`lista ${ehHoje ? "!border-blue-200" : ""}`}>
                {doDia.map((t) => (
                  <TarefaItem key={t.id} tarefa={t} responsaveis={membros.length > 1 ? membrosDe(t) : []} podeConcluir={podeConcluir(t)} />
                ))}
              </ul>
            ) : (
              <p className="rounded-[1.5rem] border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-400">
                {ehHoje ? "Nada para hoje. Aproveite." : "Sem tarefas"}
              </p>
            )}
          </section>
        );
      })}

      {membros.length > 1 && (
        <section className="space-y-2 pt-2">
          <h2 className="flex items-center gap-2 px-1 text-sm font-semibold"><Trophy size={16} strokeWidth={2} className="text-amber-600" aria-hidden />Placar da semana</h2>
          <ol className="lista">
            {pontosPorMembro.map(({ m, pts }, i) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className={`w-5 text-center font-semibold ${i === 0 ? "text-amber-600" : "text-slate-400"}`}>{i + 1}</span>
                <Avatar perfil={m} tamanho={28} />
                <span className="flex-1 font-medium">{m.display_name}</span>
                <span className="font-semibold">{pts} <span className="font-normal text-slate-500">XP</span></span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <Link
        href={`/tarefas/nova${hoje >= semana && hoje <= fim ? "" : `?data=${semana}`}`}
        className="fixed bottom-24 right-4 z-10 flex size-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_10px_30px_-8px_rgb(31_107_58/0.6)] transition duration-200 hover:-translate-y-0.5 hover:bg-blue-700 active:scale-95 md:bottom-8 md:right-8"
        aria-label="Nova tarefa"
      >
        <Plus size={26} strokeWidth={2} />
      </Link>
    </>
  );
}
