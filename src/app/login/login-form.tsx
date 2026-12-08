"use client";

import { useActionState, useState } from "react";
import { entrarComEmail, type LoginState } from "./actions";

export function LoginForm() {
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [state, action, pending] = useActionState<LoginState, FormData>(entrarComEmail, {});

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="modo" value={modo} />

      {modo === "cadastrar" && (
        <label className="block">
          <span className="text-sm font-medium">Como quer ser chamado(a)?</span>
          <input name="nome" maxLength={40} className="input" placeholder="Seu nome" />
        </label>
      )}

      <label className="block">
        <span className="text-sm font-medium">E-mail</span>
        <input name="email" type="email" required autoComplete="email" className="input" />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Senha</span>
        <input
          name="senha"
          type="password"
          required
          minLength={modo === "cadastrar" ? 8 : undefined}
          autoComplete={modo === "cadastrar" ? "new-password" : "current-password"}
          className="input"
        />
      </label>

      {state.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.erro}</p>}
      {state.aviso && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.aviso}</p>}

      <button disabled={pending} className="btn-primario w-full">
        {pending ? "Aguarde..." : modo === "entrar" ? "Entrar" : "Criar conta"}
      </button>

      <button
        type="button"
        onClick={() => setModo(modo === "entrar" ? "cadastrar" : "entrar")}
        className="w-full text-sm text-indigo-600 hover:underline"
      >
        {modo === "entrar" ? "Não tem conta? Criar agora" : "Já tem conta? Entrar"}
      </button>
    </form>
  );
}
