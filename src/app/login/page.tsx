import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Rodape } from "@/components/rodape";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";
import { entrarComProvedor } from "./actions";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect("/");

  const { erro } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-4">
      <div className="mt-auto w-full max-w-sm space-y-6 rounded-3xl bg-white p-7 shadow-[0_4px_24px_-6px_rgb(15_23_42/0.10)] ring-1 ring-slate-100">
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG pequeno e estático */}
          <img src="/icons/icon.svg" alt="" width={64} height={64} className="mx-auto size-16 rounded-[18px] shadow-lg shadow-indigo-600/30" />
          <h1 className="mt-3 text-2xl font-bold tracking-tight">Nossas Tarefas</h1>
          <p className="text-sm text-slate-500">As tarefas da casa, divididas e com pontos.</p>
        </div>

        {typeof erro === "string" && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p>
        )}

        <form action={entrarComProvedor} className="space-y-2">
          <button name="provedor" value="google" className="btn-provedor">
            <GoogleIcon /> Continuar com Google
          </button>
          <button name="provedor" value="github" className="btn-provedor">
            <GithubIcon /> Continuar com GitHub
          </button>
        </form>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" /> ou com e-mail <span className="h-px flex-1 bg-slate-200" />
        </div>

        <LoginForm />

        <p className="text-center text-xs text-slate-400">
          Ao continuar você concorda com a{" "}
          <Link href="/privacidade" className="underline">Política de Privacidade</Link>.
        </p>
      </div>
      <Rodape className="mt-auto pt-8" />
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor">
      <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/>
    </svg>
  );
}
