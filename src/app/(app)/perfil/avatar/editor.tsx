"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ACESSORIOS, CORES, MOLDURAS, ROSTOS, type AvatarDados } from "@/lib/avatar";
import { salvarAvatar } from "../actions";

type Props = { nome: string; nivel: number; inicial: AvatarDados };

export function EditorAvatar({ nome, nivel, inicial }: Props) {
  const router = useRouter();
  const [a, setA] = useState<AvatarDados>(inicial);
  const [msg, setMsg] = useState<{ erro?: string; ok?: string }>({});
  const [pendente, start] = useTransition();
  const temFoto = !!inicial.photo_url;
  const usandoFoto = temFoto && (a.use_photo ?? !a.emoji);

  const mudar = (parcial: Partial<AvatarDados>) => {
    setMsg({});
    setA((x) => ({ ...x, ...parcial }));
  };

  function salvar() {
    start(async () => {
      const r = await salvarAvatar({
        emoji: a.emoji,
        color: a.color,
        accessory: a.accessory,
        frame: a.frame,
        use_photo: temFoto ? usandoFoto : undefined,
      });
      setMsg(r);
      if (r.ok) router.refresh();
    });
  }

  const opcao = (ativo: boolean) =>
    `flex items-center justify-center rounded-xl transition ${ativo ? "bg-blue-50 ring-2 ring-blue-500" : "bg-slate-50 hover:bg-slate-100"}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-2 py-2">
        <Avatar perfil={{ display_name: nome, avatar: a }} tamanho={112} />
        <p className="text-sm text-slate-500">Nível {nivel}</p>
      </div>

      <section className="space-y-2">
        <h2 className="rotulo">Rosto</h2>
        <div className="grid grid-cols-8 gap-2">
          {temFoto && (
            <button type="button" onClick={() => mudar({ use_photo: true })} className={`${opcao(usandoFoto)} col-span-2 h-11 text-xs font-semibold`}>
              📷 Minha foto
            </button>
          )}
          {ROSTOS.map((e) => (
            <button
              type="button"
              key={e}
              onClick={() => mudar({ emoji: e, use_photo: false })}
              className={`${opcao(!usandoFoto && a.emoji === e)} h-11 text-2xl`}
            >
              {e}
            </button>
          ))}
        </div>
      </section>

      {!usandoFoto && (
        <section className="space-y-2">
          <h2 className="rotulo">Cor de fundo</h2>
          <div className="flex flex-wrap gap-2">
            {CORES.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => mudar({ color: c })}
                aria-label={`Cor ${c}`}
                className={`size-9 rounded-full ring-offset-2 ${a.color === c ? "ring-2 ring-blue-500" : "ring-1 ring-slate-200"}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="rotulo">Acessório</h2>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          <button type="button" onClick={() => mudar({ accessory: undefined })} className={`${opcao(!a.accessory)} h-16 flex-col text-xs`}>
            <span className="text-xl">🚫</span>Nenhum
          </button>
          {ACESSORIOS.map((x) => {
            const livre = nivel >= x.nivel;
            return (
              <button
                type="button"
                key={x.id}
                disabled={!livre}
                onClick={() => mudar({ accessory: x.id })}
                className={`${opcao(a.accessory === x.id)} h-16 flex-col text-xs disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span className={`text-xl ${livre ? "" : "grayscale"}`}>{x.emoji}</span>
                {livre ? x.nome : `🔒 Nível ${x.nivel}`}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="rotulo">Moldura</h2>
        <div className="grid grid-cols-5 gap-2">
          <button type="button" onClick={() => mudar({ frame: undefined })} className={`${opcao(!a.frame)} h-16 flex-col text-xs`}>
            <span className="size-6 rounded-full ring-2 ring-slate-300" />Nenhuma
          </button>
          {MOLDURAS.map((m) => {
            const livre = nivel >= m.nivel;
            return (
              <button
                type="button"
                key={m.id}
                disabled={!livre}
                onClick={() => mudar({ frame: m.id })}
                className={`${opcao(a.frame === m.id)} h-16 flex-col gap-1 text-xs disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span className="size-6 rounded-full" style={{ background: m.estilo }} />
                {livre ? m.nome : `🔒 Nv ${m.nivel}`}
              </button>
            );
          })}
        </div>
      </section>

      {msg.erro && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{msg.erro}</p>}
      {msg.ok && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{msg.ok}</p>}

      <button onClick={salvar} disabled={pendente} className="btn-primario w-full">
        {pendente ? "Salvando..." : "Salvar avatar"}
      </button>
    </div>
  );
}
