"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TOPO = [
  { href: "/", nome: "Semana" },
  { href: "/tarefas/nova", nome: "Nova tarefa" },
  { href: "/tarefas/recorrentes", nome: "Recorrentes" },
  { href: "/compras", nome: "Compras" },
  { href: "/conquistas", nome: "Conquistas" },
  { href: "/premios", nome: "Prêmios" },
  { href: "/perfil", nome: "Perfil" },
];

const BAIXO = [
  { href: "/", nome: "Semana", icone: "📋" },
  { href: "/tarefas/nova", nome: "Nova", icone: "➕" },
  { href: "/compras", nome: "Compras", icone: "🛒" },
  { href: "/conquistas", nome: "Conquistas", icone: "🏆" },
  { href: "/premios", nome: "Prêmios", icone: "🎁" },
  { href: "/perfil", nome: "Perfil", icone: "👤" },
];

// A rota mais específica que bate com o endereço é a atual
// (/tarefas/recorrentes não acende "Nova tarefa", e vice-versa).
function useAtual(hrefs: string[]) {
  const caminho = usePathname();
  return hrefs
    .filter((h) => (h === "/" ? caminho === "/" : caminho === h || caminho.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

export function NavTopo() {
  const atual = useAtual(TOPO.map((i) => i.href));
  return (
    <nav className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2.5 text-sm font-medium md:flex" aria-label="Principal">
      {TOPO.map((i) => (
        <Link key={i.href} href={i.href} className="nav-topo" aria-current={atual === i.href ? "page" : undefined}>
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}

export function NavBaixo() {
  const atual = useAtual(BAIXO.map((i) => i.href));
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-(--linha) bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      aria-label="Principal"
    >
      {BAIXO.map((i) => (
        <Link key={i.href} href={i.href} className="nav-baixo" aria-current={atual === i.href ? "page" : undefined}>
          <span className="nav-icone" aria-hidden>{i.icone}</span>
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}
