import type { Metadata } from "next";
import Link from "next/link";
import { getEu, getMembros } from "@/lib/dados";
import { ehDataValida, hoje } from "@/lib/tarefas";
import { criarTarefa } from "../actions";
import { TarefaForm } from "../tarefa-form";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Nova tarefa" };

export default async function NovaTarefa({ searchParams }: PageProps<"/tarefas/nova">) {
  const { perfil } = await getEu();
  const membros = await getMembros();
  const { data } = await searchParams;
  const dataInicial = ehDataValida(data) ? data : await hoje();

  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/" className="text-slate-500" aria-label="Voltar">←</Link>
        <h1 className="text-lg font-bold">Nova tarefa</h1>
      </div>
      <TarefaForm acao={criarTarefa} membros={membros} euId={perfil.id} dataInicial={dataInicial} />
    </section>
  );
}
