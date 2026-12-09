import Link from "next/link";
import { Bell } from "lucide-react";
import { Suspense } from "react";
import { getEu } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { InstalarApp } from "@/components/instalar-app";
import { RegistrarSW } from "@/components/registrar-sw";
import { AoVivo } from "@/components/ao-vivo";
import { BotaoTema } from "@/components/escolher-tema";
import { Rodape } from "@/components/rodape";
import { NavBaixo, NavTopo } from "@/components/navegacao";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <RegistrarSW />
      <AoVivo />
      <header className="sticky top-0 z-10 border-b border-(--linha) bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG pequeno e estático */}
            <img src="/icons/icon.svg" alt="" width={32} height={32} className="size-8 rounded-[10px]" />
            Nossas Tarefas
          </Link>
          <div className="flex items-center gap-2">
            <BotaoTema />
            <Suspense fallback={<span className="flex size-9 items-center justify-center text-slate-600"><Bell size={19} strokeWidth={1.75} /></span>}>
              <Sininho />
            </Suspense>
            <Suspense fallback={<span className="size-9 animate-pulse rounded-full bg-slate-200" />}>
              <UsuarioNoTopo />
            </Suspense>
          </div>
        </div>
        <NavTopo />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 p-4">
        <InstalarApp />
        {children}
      </main>

      {/* espaço extra no celular para não ficar atrás da barra de baixo */}
      <Rodape className="pb-24 md:pb-6" />

      <NavBaixo />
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
    <Link href="/notificacoes" className="relative flex size-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900" aria-label={`Notificações${count ? ` (${count} ${count === 1 ? "nova" : "novas"})` : ""}`}>
      <Bell size={19} strokeWidth={1.75} />
      {!!count && (
        <span className="absolute -right-1 -top-0.5 min-w-5 rounded-full bg-red-500 px-1 text-center text-[11px] font-bold leading-5 text-white">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
