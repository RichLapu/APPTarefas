import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { getEu, getMembros } from "@/lib/dados";
import {
  CAMPOS_RECORRENTE,
  categoria,
  dataCurta,
  descreverRepeticao,
  hoje as obterHoje,
  hora,
  nomeDoDia,
  type Recorrente,
} from "@/lib/tarefas";
import { alternarAtiva } from "./actions";
import { IconeCategoria } from "@/components/icone-categoria";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Tarefas recorrentes" };

type Proxima = { recurring_id: string; due_date: string; assigned_to: string };

export default async function RecorrentesPage() {
  const { supabase, perfil } = await getEu();
  const membros = await getMembros();
  const hoje = await obterHoje();

  const { data: regras } = await supabase
    .from("recurring_tasks")
    .select(CAMPOS_RECORRENTE)
    .order("active", { ascending: false })
    .order("created_at")
    .returns<Recorrente[]>();
  const lista = regras ?? [];

  const { data: proximas } = lista.length
    ? await supabase
        .from("tasks")
        .select("recurring_id, due_date, assigned_to")
        .in("recurring_id", lista.map((r) => r.id))
        .eq("status", "pending")
        .gte("due_date", hoje)
        .order("due_date")
        .returns<Proxima[]>()
    : { data: [] as Proxima[] };
  const proxima = (id: string) => proximas?.find((p) => p.recurring_id === id);
  const membro = (id: string) => membros.find((m) => m.id === id);

  return (
    <>
      <section className="card space-y-1">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-slate-500" aria-label="Voltar">←</Link>
          <h1 className="text-lg font-bold">Tarefas recorrentes</h1>
        </div>
        <p className="text-sm text-slate-500">
          Tarefas que se repetem toda semana. O app agenda as próximas duas semanas sozinho
          {membros.length > 1 ? " e reveza quem faz." : "."}
        </p>
      </section>

      {lista.length === 0 ? (
        <section className="card space-y-3 text-center">
          <div className="text-4xl">🗓️</div>
          <p className="text-sm text-slate-600">
            Nenhuma ainda. Que tal &quot;tirar o lixo&quot; às segundas e quintas ou &quot;regar as plantas&quot; no fim de semana?
          </p>
        </section>
      ) : (
        <ul className="space-y-3">
          {lista.map((r) => {
            const cat = categoria(r.category);
            const prox = proxima(r.id);
            const rodizio = r.rotation.map(membro).filter((m) => m !== undefined);
            const minha = r.created_by === perfil.id;
            return (
              <li key={r.id} className={`card space-y-3 !p-4 sm:!p-5 ${r.active ? "" : "opacity-60"}`}>
                <div className="flex items-start gap-3">
                  <IconeCategoria id={cat.id} tamanho={18} comFundo />
                  <div className="min-w-0 flex-1">
                    <Link href={`/tarefas/recorrentes/${r.id}`} className="block truncate font-semibold hover:text-blue-600">
                      {r.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {descreverRepeticao(r)}
                      {hora(r.due_time) && ` · ${hora(r.due_time)}`} · {r.points} XP
                    </p>
                    {r.end_date && <p className="text-xs text-slate-400">até {dataCurta(r.end_date)}</p>}
                  </div>
                  {!r.active && <span className="chip bg-slate-100 !text-xs text-slate-500">pausada</span>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {rodizio.map((m, i) => (
                      <span key={m.id} className="flex items-center gap-1">
                        {i > 0 && <span className="text-xs text-slate-300">→</span>}
                        <Avatar perfil={m} tamanho={24} />
                      </span>
                    ))}
                  </div>
                  {r.active && prox && (
                    <span className="text-xs text-slate-500">
                      Próxima: {prox.due_date === hoje ? "hoje" : `${nomeDoDia(prox.due_date).split("-")[0]} ${dataCurta(prox.due_date)}`}
                      {membros.length > 1 && ` · ${prox.assigned_to === perfil.id ? "você" : (membro(prox.assigned_to)?.display_name ?? "alguém")}`}
                    </span>
                  )}
                </div>

                {minha && (
                  <div className="flex gap-2 border-t border-slate-100 pt-3 text-sm">
                    <Link href={`/tarefas/recorrentes/${r.id}`} className="btn-secundario flex-1 py-1.5">Editar</Link>
                    <form action={alternarAtiva} className="flex-1">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="ativar" value={r.active ? "0" : "1"} />
                      <button className="btn-secundario w-full py-1.5">{r.active ? "⏸ Pausar" : "▶ Retomar"}</button>
                    </form>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/tarefas/recorrentes/nova" className="btn-primario w-full">+ Nova tarefa recorrente</Link>
    </>
  );
}
