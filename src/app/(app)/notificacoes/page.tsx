import type { Metadata } from "next";
import Link from "next/link";
import { getEu } from "@/lib/dados";
import { marcarTodasComoLidas } from "./actions";
import { LimparNotificacoes } from "./limpar";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Notificações" };

type Notificacao = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: { url?: string; task_id?: string } | null;
  read_at: string | null;
  created_at: string;
};

const ICONES: Record<string, string> = {
  task_assigned: "📥",
  task_done: "✅",
  recurring_created: "🔁",
  weekly_summary: "🏆",
  swap_request: "🤝",
  swap_accepted: "🙌",
  swap_declined: "🙅",
  partner_request: "🤝",
  partner_accepted: "🏠",
  level_up: "⭐",
  daily_reminder: "☀️",
  test: "🔔",
  achievement: "🏅",
  reward_redeemed: "🎁",
  reward_delivered: "🎉",
};

function destino(n: Notificacao) {
  if (n.data?.url) return n.data.url;
  if (n.data?.task_id) return `/tarefas/${n.data.task_id}`;
  if (n.type.startsWith("partner")) return "/perfil";
  return "/";
}

function quando(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function NotificacoesPage() {
  const { supabase, perfil } = await getEu();
  const { data } = await supabase
    .from("notifications")
    .select("id, type, title, body, data, read_at, created_at")
    .eq("user_id", perfil.id)
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<Notificacao[]>();
  const lista = data ?? [];
  const naoLidas = lista.filter((n) => !n.read_at).length;

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Notificações</h1>
        <div className="flex items-center gap-4">
          {naoLidas > 0 && (
            <form action={marcarTodasComoLidas}>
              <button className="text-sm text-blue-600 hover:underline">Marcar como lidas</button>
            </form>
          )}
          {lista.length > 0 && <LimparNotificacoes />}
        </div>
      </div>

      {lista.length === 0 ? (
        <section className="card text-center text-sm text-slate-500">
          <div className="text-3xl">🔕</div>
          <p className="mt-2">Nenhuma notificação ainda.</p>
          <Link href="/perfil" className="mt-2 inline-block text-blue-600">Ativar notificações no celular</Link>
        </section>
      ) : (
        <ul className="space-y-2">
          {lista.map((n) => (
            <li key={n.id}>
              <Link
                href={destino(n)}
                className={`flex gap-3 rounded-xl p-3 ring-1 ${n.read_at ? "bg-white ring-slate-200" : "bg-blue-50 ring-blue-200"}`}
              >
                <span className="text-xl">{ICONES[n.type] ?? "🔔"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{n.title}</span>
                  {n.body && <span className="block text-sm text-slate-600">{n.body}</span>}
                  <span className="block text-xs text-slate-400">{quando(n.created_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
