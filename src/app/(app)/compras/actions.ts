"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EstadoCompra = { erro?: string; ok?: number };

export async function adicionarItem(estado: EstadoCompra, form: FormData): Promise<EstadoCompra> {
  const name = String(form.get("nome") ?? "").trim();
  const quantity = String(form.get("quantidade") ?? "").trim() || null;
  if (!name) return { erro: "Escreva o que precisa comprar." };
  if (name.length > 80) return { erro: "Nome muito longo (máx. 80)." };
  if (quantity && quantity.length > 30) return { erro: "Quantidade muito longa (máx. 30)." };

  const supabase = await createClient();
  const { error } = await supabase.from("shopping_items").insert({ name, quantity });
  if (error) return { erro: "Não foi possível adicionar. Tente de novo." };
  revalidatePath("/compras");
  // ok muda a cada item: o formulário usa isso para se limpar
  return { ok: (estado.ok ?? 0) + 1 };
}

export async function marcarItem(form: FormData) {
  const supabase = await createClient();
  await supabase
    .from("shopping_items")
    .update({ checked: form.get("marcar") === "1" })
    .eq("id", String(form.get("id")));
  revalidatePath("/compras");
}

export async function apagarItem(form: FormData) {
  const supabase = await createClient();
  await supabase.from("shopping_items").delete().eq("id", String(form.get("id")));
  revalidatePath("/compras");
}

export async function limparComprados() {
  const supabase = await createClient();
  await supabase.from("shopping_items").delete().eq("checked", true);
  revalidatePath("/compras");
}
