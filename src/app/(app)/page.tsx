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
    .in("assigned_to", ids)
    .order("due_time", { ascending: true, nullsFirst: false })
    .order("created_at");
  let consultaAtrasadas = supabase
    .from("tasks")
    .select(CAMPOS_TAREFA)
    .eq("status", "pending")
    .lt("due_date", hoje)
    .in("assigned_to", ids)
    .order("due_date")
    .limit(20);
  if (soMinhas) {
    consultaSemana = consultaSemana.eq("assigned_to", perfil.id);
    consultaAtrasadas = consultaAtrasadas.eq("assigned_to", perfil.id);
  }

  const [{ data: tarefas }, { data: atrasadas }] = await Promise.all([
    consultaSemana.returns<Tarefa[]>(),
    consultaAtrasadas.returns<Tarefa[]>(),
  ]);

  const membro = (id: string) => membros.find((m) => m.id === id);
  const podeConcluir = (t: Tarefa) => t.created_by === perfil.id || t.assigned_to === perfil.id;
  const lista = tarefas ?? [];
  const feitas = lista.filter((t) => t.status === "done");
  const pontosPorMembro = membros
    .map((m) => ({ m, pts: feitas.filter((t) => t.assigned_to === m.id).reduce((s, t) => s + t.points, 0) }))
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

      <section className="card flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-lg font-bold">Olá, {perfil.display_name}! 👋</h1>
          <div className="mt-1 text-xs text-slate-500">
            Nível {perfil.level} · {tituloDoNivel(perfil.level)} · faltam {proximo - perfil.xp} XP
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${progresso}%` }} />
          </div>
          <div className="mt-2 flex gap-3 text-sm">
            <Link href="/conquistas" className="font-semibold text-orange-600">🔥 {sequenciaAtual(perfil, hoje)} {sequenciaAtual(perfil, hoje) === 1 ? "dia" : "dias"}</Link>
            <Link href="/premios" className="font-semibold text-amber-600"><Moeda /> {perfil.coins}</Link>
          </div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-emerald-600">
            {feitas.length}/{lista.length}
          </div>
          <div className="text-xs text-slate-500">na semana</div>
        </div>
      </section>

      {!perfil.household_id && (
        <section className="card border-l-4 border-indigo-500">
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
            <Link href={link({ semana: inicioDaSemana(hoje) })} className="text-xs text-indigo-600">voltar para hoje</Link>
          )}
        </div>
        <Link href={link({ semana: somarDias(semana, 7) })} className="btn-secundario px-3 py-1.5" aria-label="Próxima semana">›</Link>
      </div>

      {membros.length > 1 && (
        <div className="flex gap-2 text-sm">
          <Link href={link({ quem: undefined })} className={`rounded-full px-3 py-1 ${!soMinhas ? "bg-indigo-600 text-white" : "bg-white ring-1 ring-slate-200"}`}>Todas</Link>
          <Link href={link({ quem: "eu" })} className={`rounded-full px-3 py-1 ${soMinhas ? "bg-indigo-600 text-white" : "bg-white ring-1 ring-slate-200"}`}>Minhas</Link>
        </div>
      )}

      {(atrasadas?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-red-600">⚠️ Atrasadas ({atrasadas!.length})</h2>
          <ul className="space-y-2">
            {atrasadas!.map((t) => (
              <TarefaItem key={t.id} tarefa={t} responsavel={membro(t.assigned_to)} podeConcluir={podeConcluir(t)} atrasada />
            ))}
          </ul>
        </section>
      )}

      {dias.map((dia) => {
        const doDia = lista.filter((t) => t.due_date === dia);
        const ehHoje = dia === hoje;
        const passado = dia < hoje;
        return (
          <section key={dia} className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className={`text-sm font-semibold ${ehHoje ? "text-indigo-600" : passado ? "text-slate-400" : ""}`}>
                {ehHoje ? "Hoje" : nomeDoDia(dia)} <span className="font-normal text-slate-400">· {dataCurta(dia)}</span>
              </h2>
              {!passado && (
                <Link href={`/tarefas/nova?data=${dia}`} className="text-xs text-indigo-600 hover:underline">+ adicionar</Link>
              )}
            </div>
            {doDia.length > 0 ? (
              <ul className="space-y-2">
                {doDia.map((t) => (
                  <TarefaItem key={t.id} tarefa={t} responsavel={membros.length > 1 ? membro(t.assigned_to) : undefined} podeConcluir={podeConcluir(t)} />
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">{ehHoje ? "Nada para hoje 🎉" : "—"}</p>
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
        className="fixed bottom-20 right-4 z-10 flex size-14 items-center justify-center rounded-full bg-indigo-600 text-3xl text-white shadow-lg hover:bg-indigo-700 sm:bottom-8 sm:right-8"
        aria-label="Nova tarefa"
      >
        +
      </Link>
    </>
  );
}
