"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Check, ChevronRight, Clock3, Repeat2, UsersRound } from "lucide-react";
import { alternarConclusao } from "@/app/(app)/tarefas/actions";
import { Avatar } from "@/components/avatar";
import { IconeCategoria } from "@/components/icone-categoria";
import type { Membro } from "@/lib/dados";
import { dataCurta, hora, type Tarefa } from "@/lib/tarefas";

type Props = {
  tarefa: Tarefa;
  /** quem vai fazer (vários = tarefa em conjunto); vazio esconde os avatares */
  responsaveis?: Membro[];
  podeConcluir: boolean;
  atrasada?: boolean;
  /** mostra a seta que abre a página da tarefa (padrão: sim) */
  detalhes?: boolean;
};

// Uma linha de tarefa dentro de uma lista agrupada (<ul className="lista">).
// A linha inteira marca/desmarca; a seta à direita abre os detalhes.
export function TarefaItem({ tarefa, responsaveis = [], podeConcluir, atrasada, detalhes = true }: Props) {
  const [feita, setFeita] = useOptimistic(tarefa.status === "done");
  const [pendente, startTransition] = useTransition();
  const emConjunto = (tarefa.co_assignees?.length ?? 0) > 0;

  function alternar() {
    if (!podeConcluir || pendente) return;
    startTransition(async () => {
      setFeita(!feita);
      await alternarConclusao(tarefa.id, !feita);
    });
  }

  return (
    <li
      onClick={alternar}
      title={podeConcluir ? undefined : "Só quem criou ou quem vai fazer pode marcar"}
      className={`group flex select-none items-center gap-3 bg-white px-3.5 py-3 transition-colors duration-200 sm:px-4 ${
        podeConcluir ? "cursor-pointer hover:bg-slate-50 active:bg-slate-100" : ""
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          alternar();
        }}
        disabled={!podeConcluir || pendente}
        aria-label={feita ? `Marcar "${tarefa.title}" como não feita` : `Marcar "${tarefa.title}" como feita`}
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] transition duration-200 ${
          feita ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 group-hover:border-blue-600"
        } disabled:cursor-not-allowed`}
      >
        <Check size={14} strokeWidth={3} className={`transition duration-200 ${feita ? "scale-100 opacity-100" : "scale-50 opacity-0"}`} aria-hidden />
      </button>

      <IconeCategoria id={tarefa.category} tamanho={16} comFundo className={feita ? "opacity-50" : ""} />

      <div className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] font-medium transition-colors ${feita ? "text-slate-400 line-through decoration-slate-300" : "text-slate-900"}`}>
          {tarefa.title}
        </span>
        <span className="mt-0.5 flex items-center gap-2.5 text-xs text-slate-500">
          {atrasada && <span className="font-medium text-red-600">{dataCurta(tarefa.due_date)}</span>}
          {hora(tarefa.due_time) && (
            <span className="inline-flex items-center gap-1"><Clock3 size={12} strokeWidth={2} aria-hidden />{hora(tarefa.due_time)}</span>
          )}
          <span>{tarefa.points} XP</span>
          {emConjunto && <span className="inline-flex items-center gap-1" title="Tarefa em conjunto"><UsersRound size={12} strokeWidth={2} aria-hidden />juntos</span>}
          {tarefa.recurring_id && <Repeat2 size={13} strokeWidth={2} aria-label="Tarefa recorrente" />}
        </span>
      </div>

      {responsaveis.length > 0 && (
        <span className="flex shrink-0 -space-x-2" title={responsaveis.map((m) => m.display_name).join(", ")}>
          {responsaveis.slice(0, 3).map((m) => (
            <span key={m.id} className="rounded-full ring-2 ring-white">
              <Avatar perfil={m} tamanho={26} />
            </span>
          ))}
          {responsaveis.length > 3 && (
            <span className="flex size-[26px] items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
              +{responsaveis.length - 3}
            </span>
          )}
        </span>
      )}

      {detalhes && (
        <Link
          href={`/tarefas/${tarefa.id}`}
          onClick={(e) => e.stopPropagation()}
          className="-my-2 -mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
          aria-label={`Ver detalhes de "${tarefa.title}"`}
        >
          <ChevronRight size={18} strokeWidth={1.75} />
        </Link>
      )}
    </li>
  );
}
