"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIAS, ehDataValida } from "@/lib/tarefas";

export type EstadoRecorrente = { erro?: string };

function lerFormulario(form: FormData) {
  const title = String(form.get("titulo") ?? "").trim();
  const description = String(form.get("descricao") ?? "").trim() || null;
  const category = String(form.get("categoria") ?? "geral");
  const points = Number(form.get("pontos") ?? 10);
  const due_time = String(form.get("hora") ?? "") || null;
  const weekdays = form.getAll("dias").map(Number);
  const interval_weeks = Number(form.get("intervalo") ?? 1);
  const rotation = String(form.get("rodizio") ?? "").split(",").filter(Boolean);
  const start_date = String(form.get("inicio") ?? "");
  const end_date = String(form.get("fim") ?? "") || null;

  if (!title) return { erro: "Dê um nome para a tarefa." };
  if (title.length > 120) return { erro: "Nome muito longo (máx. 120)." };
  if (!CATEGORIAS.some((c) => c.id === category)) return { erro: "Categoria inválida." };
  if (!Number.isInteger(points) || points < 1 || points > 50) return { erro: "Pontos inválidos." };
  if (due_time && !/^\d{2}:\d{2}$/.test(due_time)) return { erro: "Horário inválido." };
  if (!weekdays.length || weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
    return { erro: "Escolha pelo menos um dia da semana." };
  if (![1, 2, 3, 4].includes(interval_weeks)) return { erro: "Intervalo inválido." };
  if (!rotation.length) return { erro: "Escolha quem vai fazer." };
  if (rotation.length > 10 || rotation.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) return { erro: "Rodízio inválido." };
  if (!ehDataValida(start_date)) return { erro: "Escolha a data de início." };
  if (end_date && (!ehDataValida(end_date) || end_date < start_date))
    return { erro: "A data final precisa ser depois do início." };

  return {
    dados: { title, description, category, points, due_time, weekdays, interval_weeks, rotation, start_date, end_date },
  };
}

function traduzir(msg: string) {
  if (/rodízio/i.test(msg)) return msg;
  if (/row-level security/i.test(msg)) return "Você só pode editar as regras que criou.";
  return "Não foi possível salvar. Tente de novo.";
}

export async function criarRecorrente(_: EstadoRecorrente, form: FormData): Promise<EstadoRecorrente> {
  const r = lerFormulario(form);
  if ("erro" in r) return { erro: r.erro };
  const supabase = await createClient();
  const { error } = await supabase.from("recurring_tasks").insert(r.dados);
  if (error) return { erro: traduzir(error.message) };
  revalidatePath("/", "layout");
  redirect("/tarefas/recorrentes");
}

export async function editarRecorrente(_: EstadoRecorrente, form: FormData): Promise<EstadoRecorrente> {
  const id = String(form.get("id") ?? "");
  const r = lerFormulario(form);
  if ("erro" in r) return { erro: r.erro };
  const supabase = await createClient();
  const { error } = await supabase.from("recurring_tasks").update(r.dados).eq("id", id);
  if (error) return { erro: traduzir(error.message) };
  revalidatePath("/", "layout");
  redirect("/tarefas/recorrentes");
}

export async function alternarAtiva(form: FormData) {
  const supabase = await createClient();
  await supabase
    .from("recurring_tasks")
    .update({ active: form.get("ativar") === "1" })
    .eq("id", String(form.get("id")));
  revalidatePath("/", "layout");
}

export async function excluirRecorrente(form: FormData) {
  const supabase = await createClient();
  await supabase.from("recurring_tasks").delete().eq("id", String(form.get("id")));
  revalidatePath("/", "layout");
  redirect("/tarefas/recorrentes");
}
