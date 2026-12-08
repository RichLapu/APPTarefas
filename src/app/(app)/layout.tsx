import Link from "next/link";
import { Suspense } from "react";
import { getEu } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { InstalarApp } from "@/components/instalar-app";
import { RegistrarSW } from "@/components/registrar-sw";
import { AoVivo } from "@/components/ao-vivo";
import { BotaoTema } from "@/components/escolher-tema";
import { Rodape } from "@/components/rodape";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <RegistrarSW />
      <AoVivo />
      <header className="sticky top-0 z-10 border-b border-slate-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">{/* eslint-disable-next-line @next/next/no-img-element -- SVG pequeno e estático */}
          <img src="/icons/icon.svg" alt="" width={32} height={32} className="size-8 rounded-[10px] shadow-md shadow-indigo-600/30" />Nossas Tarefas</Link>
          <div className="flex items-center gap-3">
            <BotaoTema />
            <Suspense fallback={<span className="text-xl">🔔</span>}>
              <Sininho />
            </Suspense>
            <Suspense fallback={<span className="size-9 animate-pulse rounded-full bg-slate-200" />}>
              <UsuarioNoTopo />
            </Suspense>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2 text-sm font-medium md:flex">
          <Link href="/" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Semana</Link>
          <Link href="/tarefas/nova" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Nova tarefa</Link>
          <Link href="/tarefas/recorrentes" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Recorrentes</Link>
          <Link href="/compras" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Compras</Link>
          <Link href="/conquistas" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Conquistas</Link>
          <Link href="/premios" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Prêmios</Link>
          <Link href="/perfil" className="rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-blue-50 hover:text-blue-600">Perfil</Link>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 p-4">
        <InstalarApp />
        {children}
      </main>

      {/* espaço extra no celular para não ficar atrás da barra de baixo */}
      <Rodape className="pb-24 md:pb-6" />

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-slate-100 bg-white/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)] text-xs md:hidden">
        <Link href="/" className="flex flex-col items-center py-2"><span className="text-xl">📋</span>Semana</Link>
        <Link href="/tarefas/nova" className="flex flex-col items-center py-2"><span className="text-xl">➕</span>Nova</Link>
        <Link href="/compras" className="flex flex-col items-center py-2"><span className="text-xl">🛒</span>Compras</Link>
        <Link href="/conquistas" className="flex flex-col items-center py-2"><span className="text-xl">🏆</span>Conquistas</Link>
        <Link href="/premios" className="flex flex-col items-center py-2"><span className="text-xl">🎁</span>Prêmios</Link>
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

async function Sininho() {
  const { supabase, perfil } = await getEu();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", perfil.id)
    .is("read_at", null);
  return (
    <Link href="/notificacoes" className="relative text-xl" aria-label={`Notificações${count ? ` (${count} ${count === 1 ? "nova" : "novas"})` : ""}`}>
      🔔
      {!!count && (
        <span className="absolute -right-2 -top-1 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] font-bold leading-5 text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
