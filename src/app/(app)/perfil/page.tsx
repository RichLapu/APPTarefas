import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getEu, formatarCodigo, type Perfil } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { AtivarNotificacoes } from "@/components/ativar-notificacoes";
import { EscolherTema } from "@/components/escolher-tema";
import { cancelarPedido, removerMembro, responderPedido, sairDoLar } from "./actions";
import { Estatisticas } from "./estatisticas";
import { CompartilharCodigo, ExcluirConta, FormEntrarNoLar, FormNome, FormNomeLar } from "./formularios";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Perfil" };

type Pedido = { id: string; requester_id: string; target_id: string; created_at: string };

export default async function PerfilPage() {
  const { supabase, perfil } = await getEu();

  const [{ data: pedidos }, { data: lar }, { data: membros }, { data: chavePublica }] = await Promise.all([
    supabase
      .from("partner_requests")
      .select("id, requester_id, target_id, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .returns<Pedido[]>(),
    perfil.household_id
      ? supabase.from("households").select("id, name, owner_id").eq("id", perfil.household_id).single()
      : Promise.resolve({ data: null }),
    perfil.household_id
      ? supabase
          .from("profiles")
          .select("id, display_name, avatar, level, xp")
          .eq("household_id", perfil.household_id)
          .order("created_at")
          .returns<(Pick<Perfil, "id" | "display_name" | "avatar" | "level" | "xp">)[]>()
      : Promise.resolve({ data: [] }),
    supabase.rpc("get_vapid_public_key"),
  ]);

  const idsOutros = [...new Set((pedidos ?? []).flatMap((p) => [p.requester_id, p.target_id]))].filter(
    (id) => id !== perfil.id,
  );
  const { data: pessoas } = idsOutros.length
    ? await supabase.from("profiles").select("id, display_name, avatar").in("id", idsOutros)
    : { data: [] };
  const nome = (id: string) => pessoas?.find((p) => p.id === id);

  const recebidos = (pedidos ?? []).filter((p) => p.target_id === perfil.id);
  const enviados = (pedidos ?? []).filter((p) => p.requester_id === perfil.id);
  const souDono = lar?.owner_id === perfil.id;

  return (
    <>
      <section className="card flex items-center gap-4">
        <Link href="/perfil/avatar" className="group relative shrink-0" aria-label="Editar avatar">
          <Avatar perfil={perfil} tamanho={72} />
          <span className="absolute -bottom-1 -right-1 rounded-full bg-white px-1.5 text-xs shadow ring-1 ring-slate-200 group-hover:bg-blue-50">✏️</span>
        </Link>
        <div className="flex-1 space-y-1">
          <FormNome atual={perfil.display_name} />
          <p className="text-sm text-slate-500">Nível {perfil.level} · {perfil.xp} XP</p>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Seu código</h2>
        <p className="text-sm text-slate-600">
          Envie este código para quem mora com você. A pessoa digita o código no app dela e você aceita o pedido aqui.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-slate-100 px-4 py-2 font-mono text-2xl tracking-widest">
            {formatarCodigo(perfil.pair_code)}
          </code>
          <CompartilharCodigo codigo={formatarCodigo(perfil.pair_code)} />
        </div>
      </section>

      {recebidos.length > 0 && (
        <section className="card space-y-3 border-l-4 border-amber-400">
          <h2 className="font-semibold">Pedidos para entrar no seu lar</h2>
          {recebidos.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              {nome(p.requester_id) && <Avatar perfil={nome(p.requester_id)!} tamanho={36} />}
              <span className="flex-1 text-sm font-medium">{nome(p.requester_id)?.display_name ?? "Alguém"}</span>
              <form action={responderPedido} className="flex gap-2">
                <input type="hidden" name="id" value={p.id} />
                <button name="aceitar" value="sim" className="btn-primario px-3 py-1.5 text-sm">Aceitar</button>
                <button name="aceitar" value="nao" className="btn-secundario px-3 py-1.5 text-sm">Recusar</button>
              </form>
            </div>
          ))}
        </section>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">{lar ? "Seu lar" : "Entrar em um lar"}</h2>

        {lar && (
          <>
            <FormNomeLar id={lar.id} atual={lar.name} />
            <ul className="divide-y divide-slate-100">
              {(membros ?? []).map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2">
                  <Avatar perfil={m} tamanho={36} />
                  <span className="flex-1 text-sm">
                    <span className="font-medium">{m.display_name}</span>
                    {m.id === perfil.id && <span className="text-slate-400"> (você)</span>}
                    {m.id === lar.owner_id && <span className="ml-1 text-xs text-amber-600">dono</span>}
                    <span className="block text-xs text-slate-500">Nível {m.level} · {m.xp} XP</span>
                  </span>
                  {souDono && m.id !== perfil.id && (
                    <form action={removerMembro}>
                      <input type="hidden" name="id" value={m.id} />
                      <button className="text-xs text-red-600 hover:underline">Remover</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="space-y-1">
          <p className="text-sm text-slate-600">
            {lar ? "Convidar mais alguém? Compartilhe seu código acima." : "Recebeu o código de alguém? Digite aqui:"}
          </p>
          {!lar && <FormEntrarNoLar />}
        </div>

        {enviados.length > 0 && (
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Aguardando resposta</p>
            {enviados.map((p) => (
              <form key={p.id} action={cancelarPedido} className="flex items-center justify-between text-sm">
                <input type="hidden" name="id" value={p.id} />
                <span>{nome(p.target_id)?.display_name ?? "Alguém"}</span>
                <button className="text-xs text-slate-500 hover:underline">Cancelar</button>
              </form>
            ))}
          </div>
        )}

        {lar && (
          <form action={sairDoLar}>
            <button className="text-sm text-red-600 hover:underline">Sair deste lar</button>
          </form>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">📊 Suas estatísticas</h2>
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}>
          <Estatisticas />
        </Suspense>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Notificações no celular</h2>
        <AtivarNotificacoes chavePublica={(chavePublica as string | null) ?? null} />
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">🎨 Aparência</h2>
        <EscolherTema />
        <p className="text-xs text-slate-500">Fica salvo neste aparelho. &quot;Automático&quot; segue o tema do celular ou computador.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">🔒 Privacidade e dados</h2>
        <p className="text-sm text-slate-600">
          Seus dados são usados só para o app funcionar. Veja a{" "}
          <Link href="/privacidade" className="text-blue-600 hover:underline">Política de Privacidade</Link>.
        </p>
        <a href="/conta/exportar" download className="btn-secundario inline-flex">⬇️ Baixar meus dados (JSON)</a>
        <div className="border-t border-slate-100 pt-3">
          <ExcluirConta />
        </div>
      </section>

      <form action="/auth/signout" method="post">
        <button className="btn-secundario w-full">Sair da conta</button>
      </form>
    </>
  );
}
