"use client";

import { useActionState, useState } from "react";
import { Avatar } from "@/components/avatar";
import type { Membro } from "@/lib/dados";
import { CATEGORIAS, DIFICULDADES, type Tarefa } from "@/lib/tarefas";
import type { EstadoTarefa } from "./actions";

type Props = {
  acao: (estado: EstadoTarefa, form: FormData) => Promise<EstadoTarefa>;
  membros: Membro[];
  euId: string;
  dataInicial: string;
  tarefa?: Tarefa;
};

export function TarefaForm({ acao, membros, euId, dataInicial, tarefa }: Props) {
  const [estado, action, pending] = useActionState(acao, {});
  const [responsavel, setResponsavel] = useState(tarefa?.assigned_to ?? euId);
  const [cat, setCat] = useState(tarefa?.category ?? "limpeza");
  const [pontos, setPontos] = useState(tarefa?.points ?? 10);

  return (
    <form action={action} className="space-y-5">
      {tarefa && <input type="hidden" name="id" value={tarefa.id} />}
      <input type="hidden" name="responsavel" value={responsavel} />
      <input type="hidden" name="categoria" value={cat} />
      <input type="hidden" name="pontos" value={pontos} />

      <label className="block">
        <span className="text-sm font-medium">O que precisa ser feito?</span>
        <input
          name="titulo"
          required
          maxLength={120}
          defaultValue={tarefa?.title}
          placeholder="Ex.: Lavar a louça do jantar"
          className="input"
          autoFocus={!tarefa}
        />
      </label>

      {membros.length > 1 && (
        <fieldset>
          <legend className="text-sm font-medium">Quem vai fazer?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {membros.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setResponsavel(m.id)}
                className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${
                  responsavel === m.id ? "bg-blue-600 text-white ring-blue-600" : "bg-white ring-slate-200"
                }`}
              >
                <Avatar perfil={m} tamanho={28} />
                {m.id === euId ? "Eu" : m.display_name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          <span className="text-sm font-medium">Dia</span>
          <input name="data" type="date" required defaultValue={tarefa?.due_date ?? dataInicial} className="input" />
        </label>
        <label className="block min-w-0">
          <span className="text-sm font-medium">Horário <span className="text-slate-400">(opcional)</span></span>
          <input name="hora" type="time" defaultValue={tarefa?.due_time?.slice(0, 5) ?? ""} className="input" />
        </label>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Categoria</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {CATEGORIAS.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-lg px-2 py-2 text-sm ring-1 ${cat === c.id ? "bg-blue-50 ring-2 ring-blue-500" : "bg-white ring-slate-200"}`}
            >
              <span className="block text-xl">{c.emoji}</span>
              {c.nome}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium">Esforço (vale quantos pontos?)</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DIFICULDADES.map((d) => (
            <button
              type="button"
              key={d.pontos}
              onClick={() => setPontos(d.pontos)}
              className={`rounded-lg px-2 py-2 text-sm ring-1 ${pontos === d.pontos ? "bg-blue-50 ring-2 ring-blue-500" : "bg-white ring-slate-200"}`}
            >
              <span className="block font-semibold">{d.nome}</span>
              <span className="block text-xs text-slate-500">{d.detalhe} · {d.pontos} XP</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="text-sm font-medium">Detalhes <span className="text-slate-400">(opcional)</span></span>
        <textarea name="descricao" rows={3} maxLength={1000} defaultValue={tarefa?.description ?? ""} className="input" />
      </label>

      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{estado.erro}</p>}

      <button disabled={pending} className="btn-primario w-full">
        {pending ? "Salvando..." : tarefa ? "Salvar alterações" : "Criar tarefa"}
      </button>
    </form>
  );
}
