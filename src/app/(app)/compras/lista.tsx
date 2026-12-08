"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import type { Membro } from "@/lib/dados";
import { adicionarItem, apagarItem, limparComprados, marcarItem } from "./actions";

export type Item = {
  id: string;
  name: string;
  quantity: string | null;
  checked: boolean;
  created_by: string | null;
  checked_by: string | null;
};

type Mudanca =
  | { tipo: "adicionar"; item: Item }
  | { tipo: "marcar"; id: string; marcar: boolean; eu: string }
  | { tipo: "apagar"; id: string }
  | { tipo: "limpar" };

function aplicar(itens: Item[], m: Mudanca): Item[] {
  switch (m.tipo) {
    case "adicionar":
      return [...itens, m.item];
    case "marcar":
      return itens.map((i) => (i.id === m.id ? { ...i, checked: m.marcar, checked_by: m.marcar ? m.eu : null } : i));
    case "apagar":
      return itens.filter((i) => i.id !== m.id);
    case "limpar":
      return itens.filter((i) => !i.checked);
  }
}

// A tela muda na hora (otimista) e o servidor salva em segundo plano.
// Se der erro, a lista volta ao que está no banco e mostra o aviso.
export function ListaCompras({ itens, membros, eu }: { itens: Item[]; membros: Membro[]; eu: string }) {
  const [lista, mudar] = useOptimistic(itens, aplicar);
  const [, startTransition] = useTransition();
  const [erro, setErro] = useState<string>();
  const form = useRef<HTMLFormElement>(null);
  const varios = membros.length > 1;
  const membro = (id: string | null) => (varios ? membros.find((m) => m.id === id) : undefined);

  function fazer(m: Mudanca, salvar: () => Promise<{ erro?: string }>) {
    setErro(undefined);
    startTransition(async () => {
      mudar(m);
      const r = await salvar();
      if (r.erro) setErro(r.erro);
    });
  }

  function adicionar(dados: FormData) {
    const nome = String(dados.get("nome") ?? "").trim();
    const quantidade = String(dados.get("quantidade") ?? "").trim();
    if (!nome) return;
    form.current?.reset();
    form.current?.querySelector<HTMLInputElement>("input[name=nome]")?.focus();
    const item: Item = { id: `novo-${crypto.randomUUID()}`, name: nome, quantity: quantidade || null, checked: false, created_by: eu, checked_by: null };
    fazer({ tipo: "adicionar", item }, () => adicionarItem(nome, quantidade));
  }

  const faltam = lista.filter((i) => !i.checked);
  const comprados = lista.filter((i) => i.checked);

  const linha = (i: Item) => {
    const novo = i.id.startsWith("novo-");
    const marcar = () => {
      if (novo) return;
      fazer({ tipo: "marcar", id: i.id, marcar: !i.checked, eu }, () => marcarItem(i.id, !i.checked));
    };
    const autor = membro(i.checked ? i.checked_by : i.created_by);
    // A linha inteira marca/desmarca; só o ✕ fica de fora.
    return (
      <li
        key={i.id}
        onClick={marcar}
        className="flex cursor-pointer select-none items-center gap-2 rounded-2xl px-1 py-1 transition hover:bg-slate-50 active:scale-[0.99]"
      >
        <button
          type="button"
          disabled={novo}
          onClick={(e) => {
            e.stopPropagation();
            marcar();
          }}
          className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left"
          aria-label={i.checked ? `Desmarcar ${i.name}` : `Marcar ${i.name} como comprado`}
        >
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold transition ${
              i.checked ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"
            }`}
          >
            {i.checked && "✓"}
          </span>
          <span className={`min-w-0 flex-1 truncate ${i.checked ? "text-slate-400 line-through" : ""}`}>
            {i.name}
            {i.quantity && <span className="ml-2 text-sm text-slate-500">{i.quantity}</span>}
          </span>
        </button>
        {autor && <Avatar perfil={autor} tamanho={22} />}
        <button
          type="button"
          disabled={novo}
          onClick={(e) => {
            e.stopPropagation();
            fazer({ tipo: "apagar", id: i.id }, () => apagarItem(i.id));
          }}
          className="flex size-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          aria-label={`Remover ${i.name}`}
        >
          ✕
        </button>
      </li>
    );
  };

  return (
    <>
      <form ref={form} action={adicionar} className="card space-y-2 !p-4 sm:!p-5">
        <div className="flex gap-2">
          <input name="nome" required maxLength={80} placeholder="O que falta? Ex.: leite" aria-label="Item" className="input !mt-0 flex-1" autoComplete="off" />
          <input name="quantidade" maxLength={30} placeholder="Qtd." aria-label="Quantidade" className="input !mt-0 w-20 sm:w-28" autoComplete="off" />
          <button className="btn-primario shrink-0 !px-4" aria-label="Adicionar">+</button>
        </div>
        {erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>}
      </form>

      {lista.length === 0 ? (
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
              <ul>{faltam.map(linha)}</ul>
            )}
          </section>

          {comprados.length > 0 && (
            <section className="card !p-2 sm:!p-3">
              <div className="flex items-center justify-between px-3 pb-1 pt-2">
                <h2 className="rotulo">No carrinho · {comprados.length}</h2>
                <button
                  type="button"
                  onClick={() => fazer({ tipo: "limpar" }, limparComprados)}
                  className="text-sm font-medium text-red-600 hover:underline"
                >
                  Limpar
                </button>
              </div>
              <ul>{comprados.map(linha)}</ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
