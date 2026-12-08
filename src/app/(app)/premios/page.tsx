import { Moeda } from "@/components/moeda";
import type { Metadata } from "next";
import Link from "next/link";
import { getEu, getMembros } from "@/lib/dados";
import { arquivarPremio, resolverResgate } from "./actions";
import { BotaoResgatar, FormNovoPremio } from "./componentes";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Prêmios" };

type Premio = { id: string; title: string; emoji: string; cost: number };
type Resgate = { id: string; user_id: string; title: string; emoji: string; cost: number; status: string; created_at: string };

export default async function PremiosPage() {
  const { supabase, perfil } = await getEu();

  if (!perfil.household_id) {
    return (
      <section className="card space-y-2 text-center">
        <div className="text-4xl">🎁</div>
        <h1 className="font-bold">Prêmios do lar</h1>
        <p className="text-sm text-slate-600">
          Aqui vocês combinam prêmios reais (escolher o filme, jantar fora...) que custam moedas ganhas nas tarefas.
          Para usar, primeiro monte o seu lar.
        </p>
        <Link href="/perfil" className="btn-primario">Conectar agora</Link>
      </section>
    );
  }

  const membros = await getMembros();
  const [{ data: premios }, { data: resgates }] = await Promise.all([
    supabase.from("rewards").select("id, title, emoji, cost").eq("active", true).order("cost").returns<Premio[]>(),
    supabase
      .from("reward_redemptions")
      .select("id, user_id, title, emoji, cost, status, created_at")
      .order("created_at", { ascending: false })
      .limit(30)
      .returns<Resgate[]>(),
  ]);
  const nome = (id: string) => (id === perfil.id ? "Você" : (membros.find((m) => m.id === id)?.display_name ?? "Alguém"));
  const pendentes = (resgates ?? []).filter((r) => r.status === "pending");
  const historico = (resgates ?? []).filter((r) => r.status !== "pending").slice(0, 10);

  return (
    <>
      <section className="card flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">Prêmios do lar</h1>
          <p className="text-xs text-slate-500">Cada XP ganho também vira 1 moeda para gastar aqui.</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-amber-600"><Moeda /> {perfil.coins}</div>
          <div className="text-xs text-slate-500">suas moedas</div>
        </div>
      </section>

      {pendentes.length > 0 && (
        <section className="card space-y-2 border-l-4 border-amber-400">
          <h2 className="font-semibold">Aguardando entrega</h2>
          {pendentes.map((r) => (
            <form key={r.id} action={resolverResgate} className="flex items-center gap-3 text-sm">
              <input type="hidden" name="id" value={r.id} />
              <span className="text-2xl">{r.emoji}</span>
              <span className="flex-1">
                <span className="font-medium">{r.title}</span>
                <span className="block text-xs text-slate-500">{nome(r.user_id)} resgatou · <Moeda /> {r.cost}</span>
              </span>
              {r.user_id === perfil.id ? (
                <button name="acao" value="cancelar" className="text-xs text-slate-500 hover:underline">Cancelar</button>
              ) : (
                <button name="acao" value="entregar" className="btn-primario px-3 py-1.5 text-sm">Entregue ✓</button>
              )}
            </form>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">🎁 Loja</h2>
        {(premios ?? []).length === 0 && <p className="text-sm text-slate-500">Nenhum prêmio ainda. Crie o primeiro abaixo!</p>}
        <ul className="space-y-2">
          {(premios ?? []).map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
              <span className="text-3xl">{p.emoji}</span>
              <span className="flex-1">
                <span className="block font-medium">{p.title}</span>
                <form action={arquivarPremio}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="text-xs text-slate-400 hover:text-red-600">remover</button>
                </form>
              </span>
              <BotaoResgatar id={p.id} custo={p.cost} saldo={perfil.coins} />
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Novo prêmio</h2>
        <FormNovoPremio lar={perfil.household_id} />
      </section>

      {historico.length > 0 && (
        <section className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-500">Histórico</h2>
          {historico.map((r) => (
            <p key={r.id} className="text-sm text-slate-500">
              {r.emoji} {r.title} · {nome(r.user_id)} · {r.status === "delivered" ? "entregue" : "cancelado"}
            </p>
          ))}
        </section>
      )}
    </>
  );
}
