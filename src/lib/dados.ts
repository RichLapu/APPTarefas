import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Perfil = {
  id: string;
  display_name: string;
  avatar: { photo_url?: string; emoji?: string; color?: string };
  pair_code: string;
  household_id: string | null;
  xp: number;
  level: number;
};

// Usuário logado + perfil. Redireciona para /login se não houver sessão.
export const getEu = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("id, display_name, avatar, pair_code, household_id, xp, level")
    .eq("id", uid)
    .single<Perfil>();

  if (!perfil) redirect("/login");
  return { supabase, perfil };
});

export function formatarCodigo(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

// XP necessário para chegar a um nível (inverso de private.level_for_xp).
export function xpDoNivel(nivel: number) {
  return 50 * (nivel - 1) ** 2;
}
