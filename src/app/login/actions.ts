"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { erro?: string; aviso?: string };

async function origem() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

function traduzir(msg: string) {
  if (/invalid login credentials/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(msg)) return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered/i.test(msg)) return "Esse e-mail já tem conta. Use \"Entrar\".";
  if (/password should be at least/i.test(msg)) return "A senha precisa ter pelo menos 6 caracteres.";
  if (/rate limit/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos.";
  return msg;
}

export async function entrarComEmail(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");
  const modo = String(form.get("modo") ?? "entrar");
  const nome = String(form.get("nome") ?? "").trim();

  if (!email || !senha) return { erro: "Preencha e-mail e senha." };

  const supabase = await createClient();

  if (modo === "cadastrar") {
    if (senha.length < 8) return { erro: "Use uma senha com pelo menos 8 caracteres." };
    const { data, error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: {
        emailRedirectTo: `${await origem()}/auth/callback`,
        data: nome ? { display_name: nome } : undefined,
      },
    });
    if (error) return { erro: traduzir(error.message) };
    if (!data.session) return { aviso: "Conta criada! Enviamos um link de confirmação para o seu e-mail." };
    redirect("/");
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: traduzir(error.message) };
  redirect("/");
}

export async function entrarComProvedor(form: FormData) {
  const provedor = form.get("provedor");
  if (provedor !== "google" && provedor !== "github") return;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provedor,
    options: { redirectTo: `${await origem()}/auth/callback` },
  });
  if (error || !data.url) {
    redirect(`/login?erro=${encodeURIComponent("Esse login ainda não está disponível.")}`);
  }
  redirect(data.url);
}
