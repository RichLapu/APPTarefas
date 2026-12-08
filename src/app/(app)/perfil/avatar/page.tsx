import type { Metadata } from "next";
import Link from "next/link";
import { getEu } from "@/lib/dados";
import { EditorAvatar } from "./editor";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Meu avatar" };

export default async function AvatarPage() {
  const { perfil } = await getEu();
  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/perfil" className="text-slate-500" aria-label="Voltar">←</Link>
        <h1 className="text-lg font-bold">Meu avatar</h1>
      </div>
      <p className="text-sm text-slate-500">Novos acessórios e molduras liberam conforme você sobe de nível.</p>
      <EditorAvatar nome={perfil.display_name} nivel={perfil.level} inicial={perfil.avatar ?? {}} />
    </section>
  );
}
