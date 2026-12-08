"use client";

import { useActionState, useEffect, useRef } from "react";
import { adicionarItem } from "./actions";

export function AdicionarItem() {
  const [estado, action, pending] = useActionState(adicionarItem, {});
  const form = useRef<HTMLFormElement>(null);

  // Depois de adicionar, limpa os campos e volta o foco para o nome.
  useEffect(() => {
    if (!estado.ok) return;
    form.current?.reset();
    form.current?.querySelector<HTMLInputElement>("input[name=nome]")?.focus();
  }, [estado.ok]);

  return (
    <form ref={form} action={action} className="card space-y-2 !p-4 sm:!p-5">
      <div className="flex gap-2">
        <input name="nome" required maxLength={80} placeholder="O que falta? Ex.: leite" aria-label="Item" className="input !mt-0 flex-1" autoComplete="off" />
        <input name="quantidade" maxLength={30} placeholder="Qtd." aria-label="Quantidade" className="input !mt-0 w-20 sm:w-28" autoComplete="off" />
        <button disabled={pending} className="btn-primario shrink-0 !px-4" aria-label="Adicionar">
          {pending ? "…" : "+"}
        </button>
      </div>
      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{estado.erro}</p>}
    </form>
  );
}
