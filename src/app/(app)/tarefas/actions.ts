"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, ehDataValida } from "@/lib/tarefas";

export type EstadoTarefa = { erro?: string };

function lerFormulario(form: FormData) {
  const title = String(form.get("titulo") ?? "").trim();
  const description = String(form.get("descricao") ?? "").trim() || null;
  const category = String(form.get("categoria") ?? "geral");
  const points = Number(form.get("pontos") ?? 10);
  const due_date = String(form.get("data") ?? "");
  const due_time = String(form.get("hora") ?? "") || null;
  const responsaveis = [...new Set(form.getAll("responsavel").map(String).filter(Boolean))];
  const [assigned_to, ...co_assignees] = responsaveis;

  if (!title) return { erro: "Dê um nome para a tarefa." };
  if (title.length > 120) return { erro: "Nome muito longo (máx. 120)." };
  if (!CATEGORIAS.some((c) => c.id === category)) return { erro: "Categoria inválida." };
  if (!Number.isInteger(points) || points < 1 || points > 50) return { erro: "Pontos inválidos." };
  if (!ehDataValida(due_date)) return { erro: "Escolha uma data." };
  if (due_time && !/^\d{2}:\d{2}$/.test(due_time)) return { erro: "Horário inválido." };
  if (!assigned_to) return { erro: "Escolha quem vai fazer." };
  if (responsaveis.length > 10 || responsaveis.some((id) => !/^[0-9a-f-]{36}$/i.test(id)))
    return { erro: "Responsáveis inválidos." };

  return { dados: { title, description, category, points, due_date, due_time, assigned_to, co_assignees } };
}

function traduzir(msg: string) {
  if (/row-level security|pessoas do seu lar/i.test(msg)) return "Você só pode criar tarefas para pessoas do seu lar.";
  return msg;
}

export async function criarTarefa(_: EstadoTarefa, form: FormData): Promise<EstadoTarefa> {
  const r = lerFormulario(form);
  if ("erro" in r) return { erro: r.erro };
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert(r.dados);
  if (error) return { erro: traduzir(error.message) };
  revalidatePath("/");
  redirect(`/?semana=${r.dados.due_date}`);
}

export async function editarTarefa(_: EstadoTarefa, form: FormData): Promise<EstadoTarefa> {
  const id = String(form.get("id") ?? "");
  const r = lerFormulario(form);
  if ("erro" in r) return { erro: r.erro };
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").update(r.dados).eq("id", id);
  if (error) return { erro: traduzir(error.message) };
  revalidatePath("/");
  redirect(`/?semana=${r.dados.due_date}`);
}

export async function alternarConclusao(id: string, concluir: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status: concluir ? "done" : "pending" })
    .eq("id", id);
  if (error) return { erro: "Não foi possível atualizar a tarefa." };
  revalidatePath("/", "layout");
  return {};
}

export async function excluirTarefa(form: FormData) {
  const supabase = await createClient();
  await supabase.from("tasks").delete().eq("id", String(form.get("id")));
  revalidatePath("/");
  redirect("/");
}

// ---------- Pedido de troca ----------
export type EstadoTroca = { erro?: string; ok?: boolean };

export async function pedirTroca(_: EstadoTroca, form: FormData): Promise<EstadoTroca> {
  const tarefa = String(form.get("tarefa") ?? "");
  const para = String(form.get("para") ?? "");
  const mensagem = String(form.get("mensagem") ?? "").trim().slice(0, 140);
  if (!para) return { erro: "Escolha para quem pedir." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_task_swap", { p_task: tarefa, p_target: para, p_message: mensagem || null });
  if (error) return { erro: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function responderTroca(form: FormData) {
  const supabase = await createClient();
  await supabase.rpc("respond_task_swap", { p_id: String(form.get("id")), p_accept: form.get("aceitar") === "1" });
  revalidatePath("/", "layout");
}

export async function cancelarTroca(form: FormData) {
  const supabase = await createClient();
  await supabase.rpc("cancel_task_swap", { p_id: String(form.get("id")) });
  revalidatePath("/", "layout");
}
