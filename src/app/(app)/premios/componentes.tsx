"use client";

import { Moeda } from "@/components/moeda";
import { useActionState, useState, useTransition } from "react";
import { criarPremio, resgatar, type EstadoPremio } from "./actions";

export function BotaoResgatar({ id, custo, saldo }: { id: string; custo: number; saldo: number }) {
  const [pendente, start] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  const [msg, setMsg] = useState<EstadoPremio>({});
  const falta = custo - saldo;

  return (
    <div className="text-right">
      {confirmando ? (
        <div className="flex items-center gap-1">
          <button
            disabled={pendente}
            onClick={() =>
              start(async () => {
                setMsg(await resgatar(id));
                setConfirmando(false);
              })
            }
            className="btn-primario px-3 py-1.5 text-sm"
          >
            {pendente ? "..." : "Confirmar"}
          </button>
          <button onClick={() => setConfirmando(false)} className="px-2 text-slate-400" aria-label="Cancelar">✕</button>
        </div>
      ) : (
        <button
          disabled={falta > 0}
          onClick={() => {
            setMsg({});
            setConfirmando(true);
          }}
          className="btn-primario px-3 py-1.5 text-sm"
        >
          <Moeda /> {custo}
        </button>
      )}
      {falta > 0 && <p className="mt-1 text-xs text-slate-400">faltam {falta}</p>}
      {msg.erro && <p className="mt-1 text-xs text-red-600">{msg.erro}</p>}
      {msg.ok && <p className="mt-1 text-xs text-emerald-600">{msg.ok}</p>}
    </div>
  );
}

const SUGESTOES = ["🎁", "🍕", "🎬", "🍦", "☕", "💆", "😴", "🎮", "🍝", "🛍️", "🌹", "🏖️"];

export function FormNovoPremio({ lar }: { lar: string }) {
  const [estado, action, pending] = useActionState<EstadoPremio, FormData>(criarPremio, {});
  const [emoji, setEmoji] = useState("🎁");

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="lar" value={lar} />
      <input type="hidden" name="emoji" value={emoji} />
      <div className="flex flex-wrap gap-1">
        {SUGESTOES.map((e) => (
          <button
            type="button"
            key={e}
            onClick={() => setEmoji(e)}
            className={`size-9 rounded-lg text-xl ${emoji === e ? "bg-indigo-100 ring-2 ring-indigo-500" : "bg-slate-50"}`}
          >
            {e}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input name="titulo" required maxLength={60} placeholder="Ex.: Massagem de 15 min" className="input mt-0 flex-1" />
        <input name="custo" type="number" required min={10} max={5000} step={5} defaultValue={100} className="input mt-0 w-24" aria-label="Custo em moedas" />
      </div>
      <button disabled={pending} className="btn-secundario w-full">Adicionar prêmio</button>
      {estado.erro && <p className="text-sm text-red-600">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-emerald-600">{estado.ok}</p>}
    </form>
  );
}
