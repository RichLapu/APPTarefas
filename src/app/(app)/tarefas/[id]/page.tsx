import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEu, getMembros } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { TarefaItem } from "@/components/tarefa-item";
import { CAMPOS_TAREFA, categoria, dataLonga, hora, nomeDoDia, responsaveisDe, type Tarefa } from "@/lib/tarefas";
import { cancelarTroca, editarTarefa, excluirTarefa, responderTroca } from "../actions";
import { PedirTroca } from "../pedir-troca";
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
  const { data: troca } = await supabase
    .from("task_swap_requests")
    .select("id, requester_id, target_id, message")
    .eq("task_id", id)
    .eq("status", "pending")
    .maybeSingle<{ id: string; requester_id: string; target_id: string; message: string | null }>();

  const membro = (uid: string | null) => membros.find((m) => m.id === uid);
  const souAutor = tarefa.created_by === perfil.id;
  const ids = responsaveisDe(tarefa);
  const emConjunto = ids.length > 1;
  const podeConcluir = souAutor || ids.includes(perfil.id);
  const responsaveis = ids.map(membro).filter((m) => m !== undefined);
  const nome = (uid: string) => (uid === perfil.id ? "você" : (membro(uid)?.display_name ?? "alguém"));
  const nomes = (lista: string[]) =>
    lista.length > 1 ? `${lista.slice(0, -1).map(nome).join(", ")} e ${nome(lista[lista.length - 1])}` : nome(lista[0]);
  const cat = categoria(tarefa.category);

  return (
    <>
      <div className="flex items-center gap-3">
        <Link href={`/?semana=${tarefa.due_date}`} className="text-slate-500" aria-label="Voltar">← Voltar</Link>
      </div>

      <ul className="lista">
        <TarefaItem tarefa={tarefa} responsaveis={responsaveis} podeConcluir={podeConcluir} detalhes={false} />
      </ul>

      <section className="card space-y-2 text-sm">
        <p>
          {cat.nome} · {nomeDoDia(tarefa.due_date)}, {dataLonga(tarefa.due_date)}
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
        {emConjunto && (
          <p className="text-slate-600">👥 Em conjunto: {nomes(ids)}. Quando alguém marcar como feita, todos ganham os pontos.</p>
        )}
        <p className="flex items-center gap-2 text-slate-500">
          Criada por {membro(tarefa.created_by) && <Avatar perfil={membro(tarefa.created_by)!} tamanho={20} />}
          {souAutor ? "você" : (membro(tarefa.created_by)?.display_name ?? "alguém")}
        </p>
        {tarefa.status === "done" && tarefa.completed_by && (
          <p className="text-emerald-700">
            ✓ Marcada como feita por{" "}
            {tarefa.completed_by === perfil.id ? "você" : (membro(tarefa.completed_by)?.display_name ?? "alguém")}
            {" "}· +{tarefa.points} XP para {nomes(ids)}
          </p>
        )}
      </section>

      {troca && troca.target_id === perfil.id && (
        <section className="card space-y-3 ring-2 ring-amber-200">
          <p className="text-sm">
            🤝 <strong>{membro(troca.requester_id)?.display_name ?? "Alguém"}</strong> pediu para você fazer esta tarefa.
          </p>
          {troca.message && <p className="rounded-xl bg-slate-50 p-3 text-sm italic text-slate-600">“{troca.message}”</p>}
          <div className="flex gap-2">
            <form action={responderTroca} className="flex-1">
              <input type="hidden" name="id" value={troca.id} />
              <input type="hidden" name="aceitar" value="0" />
              <button className="btn-secundario w-full">Agora não</button>
            </form>
            <form action={responderTroca} className="flex-1">
              <input type="hidden" name="id" value={troca.id} />
              <input type="hidden" name="aceitar" value="1" />
              <button className="btn-primario w-full">Eu faço! (+{tarefa.points} XP)</button>
            </form>
          </div>
        </section>
      )}

      {troca && troca.requester_id === perfil.id && (
        <section className="card flex items-center justify-between gap-3 text-sm">
          <span>⏳ Esperando {membro(troca.target_id)?.display_name ?? "a pessoa"} responder o pedido de troca.</span>
          <form action={cancelarTroca}>
            <input type="hidden" name="id" value={troca.id} />
            <button className="text-red-600 hover:underline">Cancelar</button>
          </form>
        </section>
      )}

      {!troca && !emConjunto && tarefa.status === "pending" && tarefa.assigned_to === perfil.id && membros.length > 1 && (
        <PedirTroca tarefaId={tarefa.id} outros={membros.filter((m) => m.id !== perfil.id)} />
      )}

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
