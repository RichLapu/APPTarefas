"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { alternarConclusao } from "@/app/(app)/tarefas/actions";
import { Avatar } from "@/components/avatar";
import type { Membro } from "@/lib/dados";
import { categoria, dataCurta, hora, type Tarefa } from "@/lib/tarefas";

type Props = {
  tarefa: Tarefa;
  responsavel?: Membro;
  podeConcluir: boolean;
  atrasada?: boolean;
  /** mostra a seta que abre a página da tarefa (padrão: sim) */
  detalhes?: boolean;
};

export function TarefaItem({ tarefa, responsavel, podeConcluir, atrasada, detalhes = true }: Props) {
  const [feita, setFeita] = useOptimistic(tarefa.status === "done");
  const [pendente, startTransition] = useTransition();
  const cat = categoria(tarefa.category);

  function alternar() {
    if (!podeConcluir || pendente) return;
    startTransition(async () => {
      setFeita(!feita);
      await alternarConclusao(tarefa.id, !feita);
    });
  }

  // O card inteiro marca/desmarca; a seta à direita abre os detalhes.
  return (
    <li
      onClick={alternar}
      title={podeConcluir ? undefined : "Só quem criou ou quem vai fazer pode marcar"}
      className={`flex select-none items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_-4px_rgb(15_23_42/0.08)] ring-1 ring-slate-100 transition ${
        podeConcluir ? "cursor-pointer active:scale-[0.99]" : ""
      } ${feita ? "opacity-60" : podeConcluir ? "hover:ring-blue-200" : ""}`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          alternar();
        }}
        disabled={!podeConcluir || pendente}
        aria-label={feita ? `Marcar "${tarefa.title}" como não feita` : `Marcar "${tarefa.title}" como feita`}
        className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm transition ${
          feita ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-emerald-500"
        } disabled:cursor-not-allowed`}
      >
        {feita && "✓"}
      </button>

      <div className="min-w-0 flex-1">
        <span className={`block truncate font-medium ${feita ? "line-through" : ""}`}>
          {cat.emoji} {tarefa.title}
        </span>
        <span className="flex gap-2 text-xs text-slate-500">
          {atrasada && <span className="font-medium text-red-600">{dataCurta(tarefa.due_date)}</span>}
          {hora(tarefa.due_time) && <span>🕐 {hora(tarefa.due_time)}</span>}
          <span>+{tarefa.points} XP</span>
          {tarefa.recurring_id && <span title="Tarefa recorrente">🔁</span>}
        </span>
      </div>

      {responsavel && <Avatar perfil={responsavel} tamanho={28} />}

      {detalhes && (
        <Link
          href={`/tarefas/${tarefa.id}`}
          onClick={(e) => e.stopPropagation()}
          className="-my-2 -mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-xl text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
          aria-label={`Ver detalhes de "${tarefa.title}"`}
        >
          ›
        </Link>
      )}
    </li>
  );
}
