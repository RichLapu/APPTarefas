"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Inscricao = { endpoint: string; keys: { p256dh: string; auth: string } };

export async function salvarInscricao(sub: Inscricao) {
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) {
    return { erro: "Inscrição inválida." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
    p_user_agent: (await headers()).get("user-agent") ?? "",
  });
  if (error) return { erro: "Não foi possível ativar." };
  return {};
}

export async function removerInscricao(endpoint: string) {
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return {};
}

export async function marcarTodasComoLidas() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", data!.claims.sub)
    .is("read_at", null);
  revalidatePath("/", "layout");
}

export async function enviarTeste() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_test_notification");
  if (error) return { erro: error.message };
  return {};
}

export async function limparNotificacoes() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { error } = await supabase.from("notifications").delete().eq("user_id", data!.claims.sub);
  revalidatePath("/", "layout");
  return error ? { erro: "Não foi possível limpar. Tente de novo." } : {};
}
