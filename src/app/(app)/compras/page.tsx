import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { getEu, getMembros, type Membro } from "@/lib/dados";
import { AdicionarItem } from "./adicionar-item";
import { apagarItem, limparComprados, marcarItem } from "./actions";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Lista de compras" };

type Item = {
  id: string;
  name: string;
  quantity: string | null;
  checked: boolean;
  created_by: string | null;
  checked_by: string | null;
};

export default async function ComprasPage() {
  const { supabase } = await getEu();
  const membros = await getMembros();

  const { data } = await supabase
    .from("shopping_items")
    .select("id, name, quantity, checked, created_by, checked_by")
    .order("checked")
    .order("checked_at", { ascending: false })
    .order("created_at")
    .returns<Item[]>();
  const itens = data ?? [];
  const faltam = itens.filter((i) => !i.checked);
  const comprados = itens.filter((i) => i.checked);
  const membro = (id: string | null) => membros.find((m) => m.id === id);
  const varios = membros.length > 1;

  return (
    <>
      <section className="card space-y-1">
        <h1 className="text-lg font-bold">🛒 Lista de compras</h1>
        <p className="text-sm text-slate-500">
          {varios ? "Compartilhada com o lar: o que alguém adiciona ou marca aparece para todos." : "Anote o que falta em casa e marque ao comprar."}
        </p>
      </section>

      <AdicionarItem />

      {itens.length === 0 ? (
        <section className="card space-y-2 text-center">
          <div className="text-4xl">🧺</div>
          <p className="text-sm text-slate-600">A lista está vazia. Adicione o primeiro item acima.</p>
        </section>
      ) : (
        <>
          <section className="card !p-2 sm:!p-3">
            <h2 className="rotulo px-3 pb-1 pt-2">Falta comprar · {faltam.length}</h2>
            {faltam.length === 0 ? (
              <p className="px-3 py-3 text-sm text-slate-500">Tudo comprado! 🎉</p>
            ) : (
              <ul>
                {faltam.map((i) => (
                  <Linha key={i.id} item={i} autor={varios ? membro(i.created_by) : undefined} />
                ))}
              </ul>
            )}
          </section>

          {comprados.length > 0 && (
            <section className="card !p-2 sm:!p-3">
              <div className="flex items-center justify-between px-3 pb-1 pt-2">
                <h2 className="rotulo">No carrinho · {comprados.length}</h2>
                <form action={limparComprados}>
                  <button className="text-sm font-medium text-red-600 hover:underline">Limpar</button>
                </form>
              </div>
              <ul>
                {comprados.map((i) => (
                  <Linha key={i.id} item={i} autor={varios ? membro(i.checked_by) : undefined} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}

function Linha({ item, autor }: { item: Item; autor?: Membro }) {
  return (
    <li className="flex items-center gap-2 rounded-2xl px-1 py-1 transition hover:bg-slate-50">
      <form action={marcarItem} className="min-w-0 flex-1">
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="marcar" value={item.checked ? "0" : "1"} />
        <button
          className="flex w-full items-center gap-3 px-2 py-2 text-left"
          aria-label={item.checked ? `Desmarcar ${item.name}` : `Marcar ${item.name} como comprado`}
        >
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold ${
              item.checked ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"
            }`}
          >
            {item.checked && "✓"}
          </span>
          <span className={`min-w-0 flex-1 truncate ${item.checked ? "text-slate-400 line-through" : ""}`}>
            {item.name}
            {item.quantity && <span className="ml-2 text-sm text-slate-500">{item.quantity}</span>}
          </span>
        </button>
      </form>
      {autor && <Avatar perfil={autor} tamanho={22} />}
      <form action={apagarItem}>
        <input type="hidden" name="id" value={item.id} />
        <button className="flex size-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600" aria-label={`Remover ${item.name}`}>
          ✕
        </button>
      </form>
    </li>
  );
}
