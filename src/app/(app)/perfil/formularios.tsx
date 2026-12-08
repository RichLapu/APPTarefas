"use client";

import { useActionState, useState } from "react";
import { enviarPedido, excluirConta, renomearLar, salvarNome, type Estado } from "./actions";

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

export function ExcluirConta() {
  const [aberto, setAberto] = useState(false);
  const [estado, action, pending] = useActionState<Estado, FormData>(excluirConta, {});
  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="text-sm font-medium text-red-600 hover:underline">
        Excluir minha conta
      </button>
    );
  }
  return (
    <form action={action} className="space-y-3 rounded-2xl bg-red-50 p-4 ring-1 ring-red-100">
      <p className="text-sm text-red-800">
        Isso apaga <strong>para sempre</strong> seu perfil, XP, conquistas, notificações e as tarefas que você criou ou
        que são suas. Você sai do lar e não dá para desfazer. Se quiser, baixe seus dados antes.
      </p>
      <label className="block text-sm text-red-800">
        Digite <strong>EXCLUIR</strong> para confirmar
        <input name="confirmacao" autoComplete="off" className="input mt-1 bg-white" />
      </label>
      <Mensagem estado={estado} />
      <div className="flex gap-2">
        <button disabled={pending} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
          {pending ? "Excluindo…" : "Excluir definitivamente"}
        </button>
        <button type="button" onClick={() => setAberto(false)} className="btn-secundario">Cancelar</button>
      </div>
    </form>
  );
}
