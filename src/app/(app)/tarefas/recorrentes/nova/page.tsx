import type { Metadata } from "next";
import Link from "next/link";
import { getEu, getMembros } from "@/lib/dados";
import { hoje } from "@/lib/tarefas";
import { criarRecorrente } from "../actions";
import { RecorrenteForm } from "../recorrente-form";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Nova tarefa recorrente" };

export default async function NovaRecorrente() {
  const { perfil } = await getEu();
  const membros = await getMembros();

  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/tarefas/recorrentes" className="text-slate-500" aria-label="Voltar">←</Link>
        <h1 className="text-lg font-bold">🔁 Nova tarefa recorrente</h1>
      </div>
      <RecorrenteForm acao={criarRecorrente} membros={membros} euId={perfil.id} hoje={await hoje()} />
    </section>
  );
}
