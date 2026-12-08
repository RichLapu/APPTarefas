import Link from "next/link";
import { getEu, xpDoNivel } from "@/lib/dados";

// Página por usuário: pode esperar os dados (mostra o loading.tsx).
export const instant = false;

export default async function Inicio() {
  const { perfil } = await getEu();
  const inicio = xpDoNivel(perfil.level);
  const proximo = xpDoNivel(perfil.level + 1);
  const progresso = Math.round(((perfil.xp - inicio) / (proximo - inicio)) * 100);

  return (
    <>
      <section className="card">
        <h1 className="text-xl font-bold">Olá, {perfil.display_name}! 👋</h1>
        <div className="mt-3 text-sm text-slate-600">
          Nível {perfil.level} · {perfil.xp} XP
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${progresso}%` }} />
          </div>
          <span className="text-xs text-slate-400">{proximo - perfil.xp} XP para o nível {perfil.level + 1}</span>
        </div>
      </section>

      {!perfil.household_id && (
        <section className="card border-l-4 border-indigo-500">
          <h2 className="font-semibold">Monte o seu lar</h2>
          <p className="mt-1 text-sm text-slate-600">
            Para dividir tarefas, conecte-se com quem mora com você usando o código de cada conta.
          </p>
          <Link href="/perfil" className="btn-primario mt-3">Conectar agora</Link>
        </section>
      )}

      <section className="card text-center text-slate-500">
        <div className="text-3xl">🧹</div>
        <p className="mt-2 text-sm">A lista de tarefas da semana chega na próxima fase.</p>
      </section>
    </>
  );
}
