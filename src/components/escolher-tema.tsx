"use client";

import { useSyncExternalStore } from "react";
import { CHAVE_TEMA, type Tema } from "@/lib/tema";

const OPCOES: { id: Tema; nome: string; icone: string }[] = [
  { id: "auto", nome: "Automático", icone: "🌓" },
  { id: "claro", nome: "Claro", icone: "☀️" },
  { id: "escuro", nome: "Escuro", icone: "🌙" },
];

const ouvintes = new Set<() => void>();
function assinar(cb: () => void) {
  ouvintes.add(cb);
  return () => ouvintes.delete(cb);
}
function lerTema(): Tema {
  const t = localStorage.getItem(CHAVE_TEMA);
  return t === "claro" || t === "escuro" ? t : "auto";
}

export function EscolherTema() {
  const tema = useSyncExternalStore(assinar, lerTema, () => "auto" as Tema);

  function escolher(t: Tema) {
    if (t === "auto") localStorage.removeItem(CHAVE_TEMA);
    else localStorage.setItem(CHAVE_TEMA, t);
    (window as unknown as { __aplicarTema?: () => void }).__aplicarTema?.();
    ouvintes.forEach((cb) => cb());
  }

  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
      {OPCOES.map((o) => (
        <button
          type="button"
          key={o.id}
          role="radio"
          aria-checked={tema === o.id}
          onClick={() => escolher(o.id)}
          className={`rounded-xl px-2 py-2.5 text-sm ring-1 transition ${
            tema === o.id ? "bg-blue-50 font-semibold text-blue-700 ring-2 ring-blue-500" : "bg-white text-slate-600 ring-slate-200"
          }`}
        >
          <span className="block text-xl">{o.icone}</span>
          {o.nome}
        </button>
      ))}
    </div>
  );
}
