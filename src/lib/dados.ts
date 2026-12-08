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

const CAMPOS_PERFIL =
  "id, display_name, avatar, pair_code, household_id, xp, level, coins, current_streak, longest_streak, last_active_date";

// Uma única consulta traz o seu perfil e os do lar (o RLS só devolve você,
// o pessoal do lar e quem tem pedido de vínculo pendente com você).
// Assim cada página economiza uma ida ao banco.
const carregar = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) redirect("/login");

  const { data: perfis } = await supabase
    .from("profiles")
    .select(CAMPOS_PERFIL)
    .order("created_at")
    .returns<Perfil[]>();

  const perfil = perfis?.find((p) => p.id === uid);
  // Sessão de uma conta apagada: encerra a sessão para não ficar em loop com /login.
  if (!perfil) redirect("/auth/signout");

  const membros = perfil.household_id
    ? perfis!.filter((p) => p.household_id === perfil.household_id)
    : [perfil];
  return { supabase, perfil, membros };
});

// Usuário logado + perfil. Redireciona para /login se não houver sessão.
export const getEu = cache(async () => {
  const { supabase, perfil } = await carregar();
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
export const getMembros = cache(async (): Promise<Membro[]> => (await carregar()).membros);
