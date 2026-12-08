"use client";

import { useEffect, useState } from "react";
import { enviarTeste, removerInscricao, salvarInscricao } from "@/app/(app)/notificacoes/actions";

type Estado = "carregando" | "sem-suporte" | "ios-instalar" | "bloqueado" | "desligado" | "ligado";

function chaveParaBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const bruto = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

async function registro() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready);
}

export function AtivarNotificacoes({ chavePublica }: { chavePublica: string | null }) {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const instalado =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone;
      let novo: Estado;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        novo = ios && !instalado ? "ios-instalar" : "sem-suporte";
      } else if (Notification.permission === "denied") {
        novo = "bloqueado";
      } else {
        const reg = await registro();
        novo = (await reg.pushManager.getSubscription()) ? "ligado" : "desligado";
      }
      if (ativo) setEstado(novo);
    })();
    return () => {
      ativo = false;
    };
  }, []);

  async function ligar() {
    if (!chavePublica) return setMsg("Notificações ainda não configuradas no servidor.");
    setOcupado(true);
    setMsg(null);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setEstado(permissao === "denied" ? "bloqueado" : "desligado");
        return;
      }
      const reg = await registro();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: chaveParaBytes(chavePublica),
      });
      const r = await salvarInscricao(JSON.parse(JSON.stringify(sub)));
      if (r.erro) throw new Error(r.erro);
      setEstado("ligado");
      setMsg("Pronto! Este aparelho vai receber as notificações.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não foi possível ativar.");
    } finally {
      setOcupado(false);
    }
  }

  async function desligar() {
    setOcupado(true);
    const reg = await registro();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removerInscricao(sub.endpoint);
      await sub.unsubscribe();
    }
    setEstado("desligado");
    setMsg(null);
    setOcupado(false);
  }

  async function testar() {
    setOcupado(true);
    const r = await enviarTeste();
    setMsg(r.erro ?? "Enviado! Deve chegar em até 1 minuto.");
    setOcupado(false);
  }

  return (
    <div className="space-y-2 text-sm">
      {estado === "carregando" && <p className="text-slate-400">Verificando...</p>}
      {estado === "sem-suporte" && <p className="text-slate-600">Este navegador não suporta notificações.</p>}
      {estado === "ios-instalar" && (
        <p className="text-slate-600">
          No iPhone, as notificações só funcionam com o app instalado: no Safari, toque em <b>Compartilhar</b> →{" "}
          <b>Adicionar à Tela de Início</b> e abra o app pelo ícone.
        </p>
      )}
      {estado === "bloqueado" && (
        <p className="text-slate-600">
          As notificações estão bloqueadas. Libere nas configurações do navegador (ícone de cadeado ao lado do endereço) e
          recarregue a página.
        </p>
      )}
      {estado === "desligado" && (
        <>
          <p className="text-slate-600">Receba um aviso quando alguém agendar ou concluir uma tarefa, e um lembrete às 8h.</p>
          <button onClick={ligar} disabled={ocupado} className="btn-primario">🔔 Ativar neste aparelho</button>
        </>
      )}
      {estado === "ligado" && (
        <>
          <p className="text-emerald-700">✓ Notificações ativas neste aparelho.</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={testar} disabled={ocupado} className="btn-secundario">Enviar teste</button>
            <button onClick={desligar} disabled={ocupado} className="btn-secundario">Desativar</button>
          </div>
        </>
      )}
      {msg && <p className="text-slate-600">{msg}</p>}
    </div>
  );
}
