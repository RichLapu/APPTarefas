"use client";

import { useEffect } from "react";

// Registra o service worker (necessário para push e para abrir o app ao tocar na notificação).
export function RegistrarSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);
  return null;
}
