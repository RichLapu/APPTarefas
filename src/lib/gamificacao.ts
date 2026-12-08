import { somarDias } from "@/lib/tarefas";

const TITULOS: [number, string][] = [
  [1, "Iniciante"],
  [3, "Ajudante da casa"],
  [5, "Mão na massa"],
  [8, "Mestre da faxina"],
  [12, "Guardião do lar"],
  [16, "Lenda doméstica"],
];

export function tituloDoNivel(nivel: number) {
  return [...TITULOS].reverse().find(([n]) => nivel >= n)?.[1] ?? TITULOS[0][1];
}

// A sequência só vale se a última tarefa feita foi hoje ou ontem.
export function sequenciaAtual(p: { current_streak: number; last_active_date: string | null }, hoje: string) {
  if (!p.last_active_date) return 0;
  return p.last_active_date >= somarDias(hoje, -1) ? p.current_streak : 0;
}
