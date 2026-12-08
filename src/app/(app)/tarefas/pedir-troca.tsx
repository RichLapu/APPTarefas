"use client";

import { useActionState, useState } from "react";
import { Avatar } from "@/components/avatar";
import type { Membro } from "@/lib/dados";
import { pedirTroca } from "./actions";

export function PedirTroca({ tarefaId, outros }: { tarefaId: string; outros: Membro[] }) {
  const [aberto, setAberto] = useState(false);
  const [para, setPara] = useState(outros.length === 1 ? outros[0].id : "");
  const [estado, action, pending] = useActionState(pedirTroca, {});

  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="btn-secundario w-full">
        🤝 Pedir para alguém fazer por mim
      </button>
    );
  }

  return (
    <form action={action} className="card space-y-3">
      <h2 className="font-semibold">🤝 Pode fazer essa por mim?</h2>
      <input type="hidden" name="tarefa" value={tarefaId} />
      <input type="hidden" name="para" value={para} />
      <div className="flex flex-wrap gap-2">
        {outros.map((m) => (
          <button
            type="button"
            key={m.id}
            onClick={() => setPara(m.id)}
            aria-pressed={para === m.id}
            className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${
              para === m.id ? "bg-blue-600 text-white ring-blue-600" : "bg-white ring-slate-200"
            }`}
          >
            <Avatar perfil={m} tamanho={28} />
            {m.display_name}
          </button>
        ))}
      </div>
      <input name="mensagem" maxLength={140} placeholder="Recado (opcional): ex. chego tarde hoje" className="input" />
      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{estado.erro}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => setAberto(false)} className="btn-secundario flex-1">Cancelar</button>
        <button disabled={pending || !para} className="btn-primario flex-1">{pending ? "Enviando..." : "Enviar pedido"}</button>
      </div>
    </form>
  );
}
