"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const CHAVE = "instalar-app-dispensado";

// Botão "Adicionar à tela inicial": nativo no Android/Chrome/Edge, instruções no iPhone (Safari).
export function InstalarApp() {
  const [evento, setEvento] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if (instalado || localStorage.getItem(CHAVE)) return;

    // No iPhone não existe evento de instalação: mostramos as instruções após um instante.
    const ehIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const timer = ehIos
      ? setTimeout(() => {
          setIos(true);
          setVisivel(true);
        }, 1000)
      : undefined;

    const aoPoderInstalar = (e: Event) => {
      e.preventDefault();
      setEvento(e as BeforeInstallPromptEvent);
      setVisivel(true);
    };
    window.addEventListener("beforeinstallprompt", aoPoderInstalar);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", aoPoderInstalar);
    };
  }, []);

  if (!visivel) return null;

  function dispensar() {
    localStorage.setItem(CHAVE, "1");
    setVisivel(false);
  }

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    await evento.userChoice;
    setEvento(null);
    setVisivel(false);
  }

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-indigo-600 p-4 text-sm text-white">
      <span className="text-2xl">📲</span>
      <div className="flex-1">
        <p className="font-semibold">Instale o app no seu celular</p>
        {ios ? (
          <p className="mt-1 text-indigo-100">
            No Safari, toque em <b>Compartilhar</b> (□↑) e depois em <b>Adicionar à Tela de Início</b>.
          </p>
        ) : (
          <button onClick={instalar} className="mt-2 rounded-lg bg-white px-3 py-1.5 font-medium text-indigo-700">
            Adicionar à tela inicial
          </button>
        )}
      </div>
      <button onClick={dispensar} aria-label="Fechar" className="text-indigo-200 hover:text-white">✕</button>
    </div>
  );
}
