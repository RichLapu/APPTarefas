"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type Resultado = { erro?: string };

export async function adicionarItem(nome: string, quantidade: string): Promise<Resultado> {
  const name = nome.trim();
  const quantity = quantidade.trim() || null;
  if (!name) return { erro: "Escreva o que precisa comprar." };
  if (name.length > 80) return { erro: "Nome muito longo (máx. 80)." };
  if (quantity && quantity.length > 30) return { erro: "Quantidade muito longa (máx. 30)." };

  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").insert({ name, quantity });
  if (error) return { erro: "Não foi possível adicionar. Tente de novo." };
  revalidatePath("/compras");
  return {};
}

export async function marcarItem(id: string, marcar: boolean): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").update({ checked: marcar }).eq("id", id);
  revalidatePath("/compras");
  return error ? { erro: "Não foi possível salvar. Tente de novo." } : {};
}

export async function apagarItem(id: string): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").delete().eq("id", id);
  revalidatePath("/compras");
  return error ? { erro: "Não foi possível remover. Tente de novo." } : {};
}

export async function limparComprados(): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").delete().eq("checked", true);
  revalidatePath("/compras");
  return error ? { erro: "Não foi possível limpar. Tente de novo." } : {};
}
