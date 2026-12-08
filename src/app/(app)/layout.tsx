import Link from "next/link";
import { Suspense } from "react";
import { getEu } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { InstalarApp } from "@/components/instalar-app";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-bold">🏠 APPTarefas</Link>
          <nav className="hidden gap-4 text-sm sm:flex">
            <Link href="/" className="hover:text-indigo-600">Semana</Link>
            <Link href="/tarefas/nova" className="hover:text-indigo-600">Nova tarefa</Link>
            <Link href="/perfil" className="hover:text-indigo-600">Perfil</Link>
          </nav>
          <Suspense fallback={<span className="size-9 animate-pulse rounded-full bg-slate-200" />}>
            <UsuarioNoTopo />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 p-4 pb-24 sm:pb-8">
        <InstalarApp />
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] text-xs sm:hidden">
        <Link href="/" className="flex flex-col items-center py-2"><span className="text-xl">📋</span>Semana</Link>
        <Link href="/tarefas/nova" className="flex flex-col items-center py-2"><span className="text-xl">➕</span>Nova</Link>
        <Link href="/perfil" className="flex flex-col items-center py-2"><span className="text-xl">👤</span>Perfil</Link>
      </nav>
    </div>
  );
}

async function UsuarioNoTopo() {
  const { perfil } = await getEu();
  return (
    <Link href="/perfil" className="flex items-center gap-2 text-sm">
      <span className="hidden text-right sm:block">
        <span className="block font-medium leading-tight">{perfil.display_name}</span>
        <span className="block text-xs text-slate-500">Nível {perfil.level}</span>
      </span>
      <Avatar perfil={perfil} tamanho={36} />
    </Link>
  );
}
