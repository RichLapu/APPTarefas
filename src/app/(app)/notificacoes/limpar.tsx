"use client";

import { useTransition } from "react";
import { limparNotificacoes } from "./actions";

export function LimparNotificacoes() {
  const [pendente, startTransition] = useTransition();

  function limpar() {
    if (!confirm("Apagar todas as notificações? Isso não pode ser desfeito.")) return;
    startTransition(async () => {
      const r = await limparNotificacoes();
      if (r.erro) alert(r.erro);
    });
  }

  return (
    <button type="button" onClick={limpar} disabled={pendente} className="text-sm text-red-600 hover:underline disabled:opacity-60">
      {pendente ? "Limpando..." : "Limpar tudo"}
    </button>
  );
}
