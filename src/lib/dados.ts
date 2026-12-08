import type { AvatarDados } from "@/lib/avatar";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Perfil = {
  id: string;
  display_name: string;
  avatar: AvatarDados;
  pair_code: string;
  household_id: string | null;
  xp: number;
  level: number;
  coins: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
};

// Usuário logado + perfil. Redireciona para /login se não houver sessão.
export const getEu = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("id, display_name, avatar, pair_code, household_id, xp, level, coins, current_streak, longest_streak, last_active_date")
    .eq("id", uid)
    .single<Perfil>();

  // Sessão de uma conta apagada: encerra a sessão para não ficar em loop com /login.
  if (!perfil) redirect("/auth/signout");
  return { supabase, perfil };
});

export function formatarCodigo(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

// XP necessário para chegar a um nível (inverso de private.level_for_xp).
export function xpDoNivel(nivel: number) {
  return 50 * (nivel - 1) ** 2;
}

export type Membro = Pick<Perfil, "id" | "display_name" | "avatar" | "level" | "xp">;

// Membros do lar (ou só você, se ainda não tiver lar).
export const getMembros = cache(async (): Promise<Membro[]> => {
  const { supabase, perfil } = await getEu();
  if (!perfil.household_id) return [perfil];
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, avatar, level, xp")
    .eq("household_id", perfil.household_id)
    .order("created_at")
    .returns<Membro[]>();
  return data?.length ? data : [perfil];
});
