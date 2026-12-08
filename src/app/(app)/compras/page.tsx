import type { Metadata } from "next";
import { getEu, getMembros } from "@/lib/dados";
import { ListaCompras, type Item } from "./lista";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Lista de compras" };

export default async function ComprasPage() {
  const { supabase, perfil } = await getEu();
  const membros = await getMembros();

  const { data } = await supabase
    .from("shopping_items")
    .select("id, name, quantity, checked, created_by, checked_by")
    .order("checked")
    .order("checked_at", { ascending: false })
    .order("created_at")
    .returns<Item[]>();

  return (
    <>
      <section className="card space-y-1">
        <h1 className="text-lg font-bold">🛒 Lista de compras</h1>
        <p className="text-sm text-slate-500">
          {membros.length > 1
            ? "Compartilhada com o lar: o que alguém adiciona ou marca aparece para todos."
            : "Anote o que falta em casa e marque ao comprar."}
        </p>
      </section>

      <ListaCompras itens={data ?? []} membros={membros} eu={perfil.id} />
    </>
  );
}
