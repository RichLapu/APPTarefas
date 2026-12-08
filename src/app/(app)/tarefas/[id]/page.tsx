import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEu, getMembros } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { TarefaItem } from "@/components/tarefa-item";
import { CAMPOS_TAREFA, categoria, dataLonga, hora, nomeDoDia, type Tarefa } from "@/lib/tarefas";
import { editarTarefa, excluirTarefa } from "../actions";
import { TarefaForm } from "../tarefa-form";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Tarefa" };

export default async function TarefaPage({ params }: PageProps<"/tarefas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, perfil } = await getEu();
  const membros = await getMembros();
  const { data: tarefa } = await supabase.from("tasks").select(CAMPOS_TAREFA).eq("id", id).maybeSingle<Tarefa>();
  if (!tarefa) notFound();

  const membro = (uid: string | null) => membros.find((m) => m.id === uid);
  const souAutor = tarefa.created_by === perfil.id;
  const podeConcluir = souAutor || tarefa.assigned_to === perfil.id;
  const cat = categoria(tarefa.category);

  return (
    <>
      <div className="flex items-center gap-3">
        <Link href={`/?semana=${tarefa.due_date}`} className="text-slate-500" aria-label="Voltar">← Voltar</Link>
      </div>

      <ul>
        <TarefaItem tarefa={tarefa} responsavel={membro(tarefa.assigned_to)} podeConcluir={podeConcluir} />
      </ul>

      <section className="card space-y-2 text-sm">
        <p>
          {cat.emoji} {cat.nome} · {nomeDoDia(tarefa.due_date)}, {dataLonga(tarefa.due_date)}
          {hora(tarefa.due_time) && ` às ${hora(tarefa.due_time)}`} · {tarefa.points} XP
        </p>
        {tarefa.description && <p className="whitespace-pre-wrap text-slate-600">{tarefa.description}</p>}
        {tarefa.recurring_id && (
          <p>
            <Link href={`/tarefas/recorrentes/${tarefa.recurring_id}`} className="text-blue-600 hover:underline">
              🔁 Faz parte de uma tarefa recorrente
            </Link>
          </p>
        )}
        <p className="flex items-center gap-2 text-slate-500">
          Criada por {membro(tarefa.created_by) && <Avatar perfil={membro(tarefa.created_by)!} tamanho={20} />}
          {souAutor ? "você" : (membro(tarefa.created_by)?.display_name ?? "alguém")}
        </p>
        {tarefa.status === "done" && tarefa.completed_by && (
          <p className="text-emerald-700">
            ✓ Marcada como feita por{" "}
            {tarefa.completed_by === perfil.id ? "você" : (membro(tarefa.completed_by)?.display_name ?? "alguém")}
            {" "}· +{tarefa.points} XP para {tarefa.assigned_to === perfil.id ? "você" : (membro(tarefa.assigned_to)?.display_name ?? "o responsável")}
          </p>
        )}
      </section>

      {souAutor && tarefa.status !== "done" && (
        <section className="card space-y-4">
          <h2 className="font-semibold">Editar</h2>
          <TarefaForm acao={editarTarefa} membros={membros} euId={perfil.id} dataInicial={tarefa.due_date} tarefa={tarefa} />
        </section>
      )}

      {souAutor && (
        <form action={excluirTarefa}>
          <input type="hidden" name="id" value={tarefa.id} />
          <button className="w-full text-sm text-red-600 hover:underline">Excluir tarefa</button>
        </form>
      )}
    </>
  );
}
