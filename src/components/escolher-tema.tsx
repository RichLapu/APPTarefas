"use client";

import { useSyncExternalStore } from "react";
import { Moon, MonitorSmartphone, Sun, type LucideIcon } from "lucide-react";
import { CHAVE_TEMA, type Tema } from "@/lib/tema";

const OPCOES: { id: Tema; nome: string; Icone: LucideIcon }[] = [
  { id: "auto", nome: "Automático", Icone: MonitorSmartphone },
  { id: "claro", nome: "Claro", Icone: Sun },
  { id: "escuro", nome: "Escuro", Icone: Moon },
];

// Avisa quem mostra o tema quando a escolha muda ou o <html> troca de tema
// (por exemplo, no modo automático quando o sistema escurece).
function assinar(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  window.addEventListener("storage", cb);
  return () => {
    obs.disconnect();
    window.removeEventListener("storage", cb);
  };
}
function lerEscolha(): Tema {
  const t = localStorage.getItem(CHAVE_TEMA);
  return t === "claro" || t === "escuro" ? t : "auto";
}
function lerAtual(): "claro" | "escuro" | null {
  const t = document.documentElement.dataset.tema;
  return t === "escuro" || t === "claro" ? t : null;
}

function escolher(t: Tema) {
  if (t === "auto") localStorage.removeItem(CHAVE_TEMA);
  else localStorage.setItem(CHAVE_TEMA, t);
  (window as unknown as { __aplicarTema?: () => void }).__aplicarTema?.();
}

// Seletor completo (perfil): automático, claro ou escuro.
export function EscolherTema() {
  const tema = useSyncExternalStore(assinar, lerEscolha, () => "auto" as Tema);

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
          <o.Icone size={20} strokeWidth={1.75} className="mx-auto mb-1" aria-hidden />
          {o.nome}
        </button>
      ))}
    </div>
  );
}

// Botão rápido da barra de cima: alterna entre claro (☀️) e escuro (🌙).
export function BotaoTema() {
  const atual = useSyncExternalStore(assinar, lerAtual, () => null);
  const escuro = atual === "escuro";

  return (
    <button
      type="button"
      onClick={() => escolher(escuro ? "claro" : "escuro")}
      className="flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      aria-label={escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
    >
      {/* antes de hidratar não sabemos o tema: evita mostrar o ícone errado */}
      <span className={atual ? "" : "invisible"}>{escuro ? <Sun size={19} strokeWidth={1.75} /> : <Moon size={19} strokeWidth={1.75} />}</span>
    </button>
  );
}
