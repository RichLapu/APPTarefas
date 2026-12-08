import { Moeda } from "@/components/moeda";
import type { Metadata } from "next";
import { getEu, getMembros, xpDoNivel } from "@/lib/dados";
import { Avatar } from "@/components/avatar";
import { hoje as obterHoje } from "@/lib/tarefas";
import { sequenciaAtual, tituloDoNivel } from "@/lib/gamificacao";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Conquistas" };

type Conquista = { code: string; name: string; description: string; icon: string; xp_bonus: number; goal: number };

export default async function ConquistasPage() {
  const { supabase, perfil } = await getEu();
  const membros = await getMembros();
  const hoje = await obterHoje();

  const [{ data: catalogo }, { data: minhas }, { data: progresso }, { data: doLar }] = await Promise.all([
    supabase.from("achievements").select("code, name, description, icon, xp_bonus, goal").order("sort").returns<Conquista[]>(),
    supabase.from("user_achievements").select("code, unlocked_at").eq("user_id", perfil.id),
    supabase.rpc("my_achievement_progress"),
    supabase
      .from("profiles")
      .select("id, display_name, avatar, xp, level, current_streak, last_active_date")
      .in("id", membros.map((m) => m.id))
      .order("xp", { ascending: false }),
  ]);

  const desbloqueadas = new Map((minhas ?? []).map((m) => [m.code, m.unlocked_at as string]));
  const prog = new Map(((progresso ?? []) as { code: string; progress: number }[]).map((p) => [p.code, p.progress]));
  const inicio = xpDoNivel(perfil.level);
  const proximo = xpDoNivel(perfil.level + 1);
  const pct = Math.round(((perfil.xp - inicio) / (proximo - inicio)) * 100);
  const seq = sequenciaAtual(perfil, hoje);

  return (
    <>
      <section className="card space-y-3">
        <div className="flex items-center gap-4">
          <Avatar perfil={perfil} tamanho={56} />
          <div className="flex-1">
            <p className="text-xs uppercase tracking-wide text-indigo-600">{tituloDoNivel(perfil.level)}</p>
            <h1 className="text-xl font-bold">Nível {perfil.level}</h1>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">{perfil.xp} XP · faltam {proximo - perfil.xp} para o nível {perfil.level + 1}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-orange-50 p-2">
            <div className="text-xl font-bold text-orange-600">🔥 {seq}</div>
            <div className="text-xs text-slate-500">dias seguidos</div>
          </div>
          <div className="rounded-xl bg-amber-50 p-2">
            <div className="text-xl font-bold text-amber-600"><Moeda /> {perfil.coins}</div>
            <div className="text-xs text-slate-500">moedas</div>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2">
            <div className="text-xl font-bold text-emerald-600">{desbloqueadas.size}/{catalogo?.length ?? 0}</div>
            <div className="text-xs text-slate-500">conquistas</div>
          </div>
        </div>
        <p className="text-xs text-slate-400">Recorde de sequência: {perfil.longest_streak} dias.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">🏅 Conquistas</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(catalogo ?? []).map((c) => {
            const em = desbloqueadas.get(c.code);
            const p = Math.min(prog.get(c.code) ?? 0, c.goal);
            return (
              <li
                key={c.code}
                className={`rounded-xl p-3 text-center ring-1 ${em ? "bg-white ring-amber-300" : "bg-slate-50 ring-slate-200"}`}
              >
                <div className={`text-3xl ${em ? "" : "opacity-30 grayscale"}`}>{c.icon}</div>
                <div className="mt-1 text-sm font-semibold">{c.name}</div>
                <div className="text-xs text-slate-500">{c.description}</div>
                {em ? (
                  <div className="mt-1 text-xs text-amber-600">
                    ✓ {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(em))}
                  </div>
                ) : (
                  <>
                    {c.goal > 1 && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${(p / c.goal) * 100}%` }} />
                      </div>
                    )}
                    <div className="mt-1 text-xs text-slate-400">
                      {c.goal > 1 ? `${p}/${c.goal} · ` : ""}+{c.xp_bonus} XP
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {(doLar?.length ?? 0) > 1 && (
        <section className="card space-y-2">
          <h2 className="font-semibold">👑 Ranking do lar (todos os tempos)</h2>
          {doLar!.map((m, i) => (
            <div key={m.id} className="flex items-center gap-3 text-sm">
              <span className="w-5 text-center">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
              <Avatar perfil={m} tamanho={32} />
              <span className="flex-1">
                <span className="font-medium">{m.display_name}</span>
                <span className="block text-xs text-slate-500">
                  Nível {m.level} · {tituloDoNivel(m.level)} · 🔥 {sequenciaAtual(m, hoje)}
                </span>
              </span>
              <span className="font-semibold">{m.xp} XP</span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
