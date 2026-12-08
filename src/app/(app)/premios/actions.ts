"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EstadoPremio = { erro?: string; ok?: string };

export async function criarPremio(_: EstadoPremio, form: FormData): Promise<EstadoPremio> {
  const title = String(form.get("titulo") ?? "").trim();
  const emoji = String(form.get("emoji") ?? "🎁").trim() || "🎁";
  const cost = Number(form.get("custo"));
  const household_id = String(form.get("lar") ?? "");
  if (!title || title.length > 60) return { erro: "Dê um nome de até 60 letras." };
  if (!Number.isInteger(cost) || cost < 10 || cost > 5000) return { erro: "O custo vai de 10 a 5000 moedas." };
  if ([...emoji].length > 2) return { erro: "Use só um emoji." };

  const supabase = await createClient();
  const { error } = await supabase.from("rewards").insert({ title, emoji, cost, household_id });
  if (error) return { erro: "Não foi possível criar o prêmio." };
  revalidatePath("/premios");
  return { ok: "Prêmio criado!" };
}

export async function arquivarPremio(form: FormData) {
  const supabase = await createClient();
  await supabase.from("rewards").update({ active: false }).eq("id", String(form.get("id")));
  revalidatePath("/premios");
}

export async function resgatar(id: string): Promise<EstadoPremio> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_reward", { p_reward: id });
  if (error) return { erro: error.message };
  revalidatePath("/", "layout");
  return { ok: "Resgatado! Avisamos o pessoal do lar." };
}

export async function resolverResgate(form: FormData) {
  const supabase = await createClient();
  await supabase.rpc("resolve_redemption", {
    p_id: String(form.get("id")),
    p_delivered: form.get("acao") === "entregar",
  });
  revalidatePath("/", "layout");
}
