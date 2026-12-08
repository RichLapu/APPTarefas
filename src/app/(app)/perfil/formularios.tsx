"use client";

import { useActionState, useState } from "react";
import { enviarPedido, renomearLar, salvarNome, type Estado } from "./actions";

function Mensagem({ estado }: { estado: Estado }) {
  if (estado.erro) return <p className="text-sm text-red-600">{estado.erro}</p>;
  if (estado.ok) return <p className="text-sm text-emerald-600">{estado.ok}</p>;
  return null;
}

export function CompartilharCodigo({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    const texto = `Entre no meu lar no Nossas Tarefas com o código ${codigo}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Nossas Tarefas", text: texto, url: location.origin });
        return;
      } catch {
        /* usuário cancelou: cai para copiar */
      }
    }
    await navigator.clipboard.writeText(codigo);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <button type="button" onClick={compartilhar} className="btn-secundario">
      {copiado ? "Copiado ✓" : "Compartilhar código"}
    </button>
  );
}

export function FormEntrarNoLar() {
  const [estado, action, pending] = useActionState<Estado, FormData>(enviarPedido, {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input
          name="codigo"
          required
          maxLength={9}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoComplete="off"
          className="input mt-0 font-mono uppercase tracking-widest"
        />
        <button disabled={pending} className="btn-primario shrink-0">{pending ? "..." : "Enviar"}</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}

export function FormNome({ atual }: { atual: string }) {
  const [estado, action, pending] = useActionState<Estado, FormData>(salvarNome, {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input name="nome" defaultValue={atual} maxLength={40} required className="input mt-0" />
        <button disabled={pending} className="btn-secundario shrink-0">Salvar</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}

export function FormNomeLar({ id, atual }: { id: string; atual: string }) {
  const [estado, action, pending] = useActionState<Estado, FormData>(renomearLar, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex gap-2">
        <input name="nome" defaultValue={atual} maxLength={40} required className="input mt-0" />
        <button disabled={pending} className="btn-secundario shrink-0">Salvar</button>
      </div>
      <Mensagem estado={estado} />
    </form>
  );
}
