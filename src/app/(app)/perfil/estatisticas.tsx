import { createClient } from "@/lib/supabase/server";
import { categoria } from "@/lib/tarefas";
import { IconeCategoria } from "@/components/icone-categoria";

type Stats = {
  total: number;
  ultimos_30: number;
  no_prazo: number;
  xp_tarefas: number;
  pedidas_por_outros: number;
  agendadas_para_outros: number;
  pendentes: number;
  por_categoria: Record<string, number>;
  por_dia_semana: Record<string, number>;
  por_hora: Record<string, number>;
};

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const FAIXAS: Record<string, string> = { manha: "🌅 de manhã", tarde: "☀️ à tarde", noite: "🌙 à noite" };

export async function Estatisticas() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_stats");
  const s = data as Stats | null;

  if (!s || s.total === 0) {
    return <p className="text-sm text-slate-500">Conclua algumas tarefas para ver suas estatísticas aqui. 📊</p>;
  }

  const pontualidade = Math.round((s.no_prazo / s.total) * 100);
  const categorias = Object.entries(s.por_categoria).sort((a, b) => b[1] - a[1]);
  const maxCat = categorias[0]?.[1] ?? 1;
  const dias = DIAS.map((nome, i) => ({ nome, n: s.por_dia_semana[String(i + 1)] ?? 0 }));
  const maxDia = Math.max(...dias.map((d) => d.n), 1);
  const melhorDia = dias.reduce((a, b) => (b.n > a.n ? b : a));
  const faixa = Object.entries(s.por_hora).sort((a, b) => b[1] - a[1])[0]?.[0];

  const tiles = [
    { rotulo: "Concluídas", valor: s.total, cor: "bg-blue-50 text-blue-600", icone: "✅" },
    { rotulo: "Últimos 30 dias", valor: s.ultimos_30, cor: "bg-violet-50 text-violet-600", icone: "📆" },
    { rotulo: "No prazo", valor: `${pontualidade}%`, cor: "bg-emerald-50 text-emerald-600", icone: "⏱️" },
    { rotulo: "Pendentes", valor: s.pendentes, cor: "bg-amber-50 text-amber-600", icone: "📌" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.rotulo} className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
            <span className={`icone-tile ${t.cor}`}>{t.icone}</span>
            <span>
              <span className="block text-xs text-slate-500">{t.rotulo}</span>
              <span className="block text-lg font-bold">{t.valor}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="rotulo">Por categoria</h3>
        {categorias.map(([cat, n]) => {
          const c = categoria(cat);
          return (
            <div key={cat} className="flex items-center gap-2 text-sm">
              <span className="flex w-28 shrink-0 items-center gap-1.5 truncate"><IconeCategoria id={c.id} tamanho={14} />{c.nome}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-blue-500" style={{ width: `${(n / maxCat) * 100}%` }} />
              </span>
              <span className="w-6 text-right font-semibold">{n}</span>
            </div>
          );
        })}
      </div>

      <div className="space-y-2">
        <h3 className="rotulo">Por dia da semana</h3>
        <div className="flex h-24 items-end gap-2">
          {dias.map((d) => (
            <div key={d.nome} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs text-slate-500">{d.n || ""}</span>
              <span
                className={`w-full rounded-t-lg ${d === melhorDia ? "bg-blue-500" : "bg-blue-200"}`}
                style={{ height: `${Math.max((d.n / maxDia) * 64, 4)}px` }}
              />
              <span className="text-xs text-slate-500">{d.nome}</span>
            </div>
          ))}
        </div>
      </div>

      <ul className="space-y-1 text-sm text-slate-600">
        {melhorDia.n > 0 && <li>🏅 Seu dia mais produtivo é <b>{melhorDia.nome.toLowerCase()}</b>.</li>}
        {faixa && <li>🕐 Você costuma fazer as tarefas <b>{FAIXAS[faixa]}</b>.</li>}
        <li>🤝 Fez <b>{s.pedidas_por_outros}</b> tarefas pedidas por outras pessoas e agendou <b>{s.agendadas_para_outros}</b> para o lar.</li>
        <li>⭐ <b>{s.xp_tarefas} XP</b> ganhos com tarefas.</li>
      </ul>
    </div>
  );
}
