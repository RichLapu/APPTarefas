import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getEu, getMembros } from "@/lib/dados";
import { CAMPOS_RECORRENTE, categoria, descreverRepeticao, hoje, hora, type Recorrente } from "@/lib/tarefas";
import { editarRecorrente, excluirRecorrente } from "../actions";
import { RecorrenteForm } from "../recorrente-form";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Tarefa recorrente" };

export default async function RecorrentePage({ params }: PageProps<"/tarefas/recorrentes/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { supabase, perfil } = await getEu();
  const membros = await getMembros();
  const { data: regra } = await supabase
    .from("recurring_tasks")
    .select(CAMPOS_RECORRENTE)
    .eq("id", id)
    .maybeSingle<Recorrente>();
  if (!regra) notFound();

  const minha = regra.created_by === perfil.id;
  const autor = membros.find((m) => m.id === regra.created_by);
  const cat = categoria(regra.category);

  return (
    <>
      <div className="flex items-center gap-3">
        <Link href="/tarefas/recorrentes" className="text-slate-500" aria-label="Voltar">← Voltar</Link>
      </div>

      <section className="card space-y-2 text-sm">
        <h1 className="text-lg font-bold">{cat.emoji} {regra.title}</h1>
        <p>
          🔁 {descreverRepeticao(regra)}
          {hora(regra.due_time) && ` às ${hora(regra.due_time)}`} · {regra.points} XP
          {!regra.active && " · pausada"}
        </p>
        {regra.description && <p className="whitespace-pre-wrap text-slate-600">{regra.description}</p>}
        <p className="flex items-center gap-2 text-slate-500">
          Criada por {autor && <Avatar perfil={autor} tamanho={20} />}
          {minha ? "você" : (autor?.display_name ?? "alguém")}
        </p>
      </section>

      {minha ? (
        <>
          <section className="card space-y-4">
            <h2 className="font-semibold">Editar</h2>
            <RecorrenteForm acao={editarRecorrente} membros={membros} euId={perfil.id} hoje={await hoje()} regra={regra} />
          </section>
          <form action={excluirRecorrente}>
            <input type="hidden" name="id" value={regra.id} />
            <button className="w-full text-sm text-red-600 hover:underline">
              Excluir regra (as próximas tarefas pendentes somem; o histórico fica)
            </button>
          </form>
        </>
      ) : (
        <p className="text-center text-xs text-slate-500">Só quem criou pode editar esta regra.</p>
      )}
    </>
  );
}
