"use client";

import { useActionState, useState } from "react";
import { Avatar } from "@/components/avatar";
import type { Membro } from "@/lib/dados";
import { CATEGORIAS, DIAS_SEMANA, DIFICULDADES, type Recorrente } from "@/lib/tarefas";
import type { EstadoRecorrente } from "./actions";
import { IconeCategoria } from "@/components/icone-categoria";

type Props = {
  acao: (estado: EstadoRecorrente, form: FormData) => Promise<EstadoRecorrente>;
  membros: Membro[];
  euId: string;
  hoje: string;
  regra?: Recorrente;
};

const ATALHOS = [
  { nome: "Todo dia", dias: [1, 2, 3, 4, 5, 6, 7] },
  { nome: "Dias úteis", dias: [1, 2, 3, 4, 5] },
  { nome: "Fim de semana", dias: [6, 7] },
];

export function RecorrenteForm({ acao, membros, euId, hoje, regra }: Props) {
  const [estado, action, pending] = useActionState(acao, {});
  const [dias, setDias] = useState<number[]>(regra?.weekdays ?? []);
  const [intervalo, setIntervalo] = useState(regra?.interval_weeks ?? 1);
  // só quem ainda está no lar (quem saiu é ignorado na geração)
  const [rodizio, setRodizio] = useState<string[]>(
    (regra?.rotation ?? [euId]).filter((id) => membros.some((m) => m.id === id)),
  );
  const [cat, setCat] = useState(regra?.category ?? "limpeza");
  const [pontos, setPontos] = useState(regra?.points ?? 10);

  const alternarDia = (n: number) =>
    setDias((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n].sort((a, b) => a - b)));
  const alternarMembro = (id: string) =>
    setRodizio((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  const nome = (id: string) => (id === euId ? "Eu" : (membros.find((m) => m.id === id)?.display_name ?? "?"));

  return (
    <form action={action} className="space-y-5">
      {regra && <input type="hidden" name="id" value={regra.id} />}
      <input type="hidden" name="rodizio" value={rodizio.join(",")} />
      <input type="hidden" name="categoria" value={cat} />
      <input type="hidden" name="pontos" value={pontos} />
      <input type="hidden" name="intervalo" value={intervalo} />
      {dias.map((d) => (
        <input key={d} type="hidden" name="dias" value={d} />
      ))}

      <label className="block">
        <span className="text-sm font-medium">O que se repete?</span>
        <input
          name="titulo"
          required
          maxLength={120}
          defaultValue={regra?.title}
          placeholder="Ex.: Tirar o lixo"
          className="input"
          autoFocus={!regra}
        />
      </label>

      <fieldset>
        <legend className="text-sm font-medium">Em quais dias?</legend>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {DIAS_SEMANA.map((d) => (
            <button
              type="button"
              key={d.n}
              onClick={() => alternarDia(d.n)}
              aria-pressed={dias.includes(d.n)}
              className={`rounded-xl py-2 text-sm font-medium ring-1 transition ${
                dias.includes(d.n) ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-slate-600 ring-slate-200"
              }`}
            >
              {d.curto}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {ATALHOS.map((a) => (
            <button
              type="button"
              key={a.nome}
              onClick={() => setDias(a.dias)}
              className="chip !py-0.5 !text-xs text-blue-600 ring-1 ring-blue-100 hover:bg-blue-50"
            >
              {a.nome}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium">Com que frequência?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <button
              type="button"
              key={n}
              onClick={() => setIntervalo(n)}
              className={`rounded-lg px-2 py-2 text-sm ring-1 ${intervalo === n ? "bg-blue-50 ring-2 ring-blue-500" : "bg-white ring-slate-200"}`}
            >
              {n === 1 ? "Toda semana" : `A cada ${n} semanas`}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium">
          {membros.length > 1 ? "Quem participa do rodízio?" : "Quem vai fazer?"}
        </legend>
        {membros.length > 1 && (
          <p className="text-xs text-slate-500">Toque na ordem da vez. Com uma pessoa só, ela faz sempre.</p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {membros.map((m) => {
            const pos = rodizio.indexOf(m.id);
            return (
              <button
                type="button"
                key={m.id}
                onClick={() => alternarMembro(m.id)}
                aria-pressed={pos >= 0}
                className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm ring-1 ${
                  pos >= 0 ? "bg-blue-600 text-white ring-blue-600" : "bg-white ring-slate-200"
                }`}
              >
                <Avatar perfil={m} tamanho={28} />
                {m.id === euId ? "Eu" : m.display_name}
                {pos >= 0 && membros.length > 1 && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-white text-xs font-bold text-blue-600">
                    {pos + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {rodizio.length > 1 && (
          <p className="mt-2 text-xs text-slate-500">
            Vez de cada um: {rodizio.map(nome).join(" → ")} → {nome(rodizio[0])}...
          </p>
        )}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          <span className="text-sm font-medium">Começa em</span>
          <input name="inicio" type="date" required defaultValue={regra?.start_date ?? hoje} className="input" />
        </label>
        <label className="block min-w-0">
          <span className="text-sm font-medium">Termina em <span className="text-slate-400">(opcional)</span></span>
          <input name="fim" type="date" defaultValue={regra?.end_date ?? ""} className="input" />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium">Horário <span className="text-slate-400">(opcional)</span></span>
        <input name="hora" type="time" defaultValue={regra?.due_time?.slice(0, 5) ?? ""} className="input" />
      </label>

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
              <IconeCategoria id={c.id} tamanho={20} className="mx-auto mb-1" />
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
        <textarea name="descricao" rows={3} maxLength={1000} defaultValue={regra?.description ?? ""} className="input" />
      </label>

      {regra && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          Ao salvar, as próximas tarefas pendentes desta regra são refeitas com as novas configurações. As já feitas ficam como estão.
        </p>
      )}

      {estado.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{estado.erro}</p>}

      <button disabled={pending || !dias.length || !rodizio.length} className="btn-primario w-full">
        {pending ? "Salvando..." : regra ? "Salvar alterações" : "Criar tarefa recorrente"}
      </button>
    </form>
  );
}
