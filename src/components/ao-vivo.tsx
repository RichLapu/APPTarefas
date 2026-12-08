"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Recarrega a tela quando alguém do lar mexe nas tarefas ou nas compras, ou chega uma notificação.
export function AoVivo() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const atualizar = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    const canal = supabase
      .channel("ao-vivo")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_items" }, atualizar)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, atualizar)
      .subscribe();

    return () => {
      clearTimeout(timer);
      supabase.removeChannel(canal);
    };
  }, [router]);

  return null;
}
