"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Estado = { erro?: string; ok?: string };

function limpar(msg: string) {
  return msg.replace(/^.*?:\s*/, "") || "Algo deu errado.";
}

export async function enviarPedido(_: Estado, form: FormData): Promise<Estado> {
  const codigo = String(form.get("codigo") ?? "").trim();
  if (!codigo) return { erro: "Digite um código." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_partner_request", { p_code: codigo });
  if (error) return { erro: error.message };
  revalidatePath("/perfil");
  return { ok: "Pedido enviado! Agora é só a pessoa aceitar." };
}

export async function responderPedido(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_partner_request", {
    p_request_id: String(form.get("id")),
    p_accept: form.get("aceitar") === "sim",
  });
  if (error) console.error(limpar(error.message));
  revalidatePath("/", "layout");
}

export async function cancelarPedido(form: FormData) {
  const supabase = await createClient();
  await supabase.rpc("cancel_partner_request", { p_request_id: String(form.get("id")) });
  revalidatePath("/perfil");
}

export async function sairDoLar() {
  const supabase = await createClient();
  await supabase.rpc("leave_household");
  revalidatePath("/", "layout");
}

export async function excluirConta(_: Estado, form: FormData): Promise<Estado> {
  if (String(form.get("confirmacao") ?? "").trim().toUpperCase() !== "EXCLUIR") {
    return { erro: "Digite EXCLUIR para confirmar." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { erro: "Não foi possível excluir a conta. Tente de novo." };
  await supabase.auth.signOut();
  redirect("/login");
}

export async function removerMembro(form: FormData) {
  const supabase = await createClient();
  await supabase.rpc("remove_household_member", { p_member: String(form.get("id")) });
  revalidatePath("/perfil");
}

export async function salvarNome(_: Estado, form: FormData): Promise<Estado> {
  const nome = String(form.get("nome") ?? "").trim();
  if (nome.length < 1 || nome.length > 40) return { erro: "O nome deve ter de 1 a 40 caracteres." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { error } = await supabase.from("profiles").update({ display_name: nome }).eq("id", data!.claims.sub);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: "Nome atualizado." };
}

export async function renomearLar(_: Estado, form: FormData): Promise<Estado> {
  const nome = String(form.get("nome") ?? "").trim();
  const id = String(form.get("id") ?? "");
  if (nome.length < 1 || nome.length > 40) return { erro: "O nome deve ter de 1 a 40 caracteres." };
  const supabase = await createClient();
  const { error } = await supabase.from("households").update({ name: nome }).eq("id", id);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/perfil");
  return { ok: "Nome do lar atualizado." };
}

export async function salvarAvatar(avatar: {
  emoji?: string;
  color?: string;
  accessory?: string;
  frame?: string;
  use_photo?: boolean;
}): Promise<Estado> {
  const limpo = Object.fromEntries(Object.entries(avatar).filter(([, v]) => v !== undefined && v !== ""));
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { error } = await supabase.from("profiles").update({ avatar: limpo }).eq("id", data!.claims.sub);
  if (error) return { erro: error.message.includes("libera") ? error.message : "Não foi possível salvar o avatar." };
  revalidatePath("/", "layout");
  return { ok: "Avatar salvo!" };
}
