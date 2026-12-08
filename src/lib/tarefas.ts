import { io } from "next/cache";

export const CATEGORIAS = [
  { id: "limpeza", nome: "Limpeza", emoji: "🧹" },
  { id: "cozinha", nome: "Cozinha", emoji: "🍳" },
  { id: "roupas", nome: "Roupas", emoji: "👕" },
  { id: "compras", nome: "Compras", emoji: "🛒" },
  { id: "pets", nome: "Pets", emoji: "🐾" },
  { id: "jardim", nome: "Plantas", emoji: "🌱" },
  { id: "contas", nome: "Contas", emoji: "💰" },
  { id: "manutencao", nome: "Manutenção", emoji: "🔧" },
  { id: "geral", nome: "Geral", emoji: "📌" },
] as const;

export const DIFICULDADES = [
  { pontos: 5, nome: "Rápida", detalhe: "até 10 min" },
  { pontos: 10, nome: "Média", detalhe: "até 30 min" },
  { pontos: 20, nome: "Pesada", detalhe: "mais de 30 min" },
  { pontos: 35, nome: "Épica", detalhe: "faxina, mutirão" },
] as const;

export function categoria(id: string) {
  return CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1];
}

export type Tarefa = {
  id: string;
  created_by: string;
  assigned_to: string;
  title: string;
  description: string | null;
  category: string;
  points: number;
  due_date: string; // YYYY-MM-DD
  due_time: string | null; // HH:MM:SS
  status: "pending" | "done" | "cancelled";
  completed_at: string | null;
  completed_by: string | null;
};

export const CAMPOS_TAREFA =
  "id, created_by, assigned_to, title, description, category, points, due_date, due_time, status, completed_at, completed_by";

// ---------- Datas (sempre no fuso do Brasil, mesmo com o servidor em UTC) ----------
const FUSO = "America/Sao_Paulo";

export async function hoje(): Promise<string> {
  await io(); // a data muda por requisição: fora do esqueleto pré-renderizado
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date());
}

function paraUTC(dia: string) {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export function somarDias(dia: string, n: number) {
  const dt = paraUTC(dia);
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

// Segunda-feira da semana do dia informado.
export function inicioDaSemana(dia: string) {
  const dow = paraUTC(dia).getUTCDay(); // 0 = domingo
  return somarDias(dia, dow === 0 ? -6 : 1 - dow);
}

export function ehDataValida(dia: unknown): dia is string {
  return typeof dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dia) && !isNaN(paraUTC(dia).getTime());
}

export function nomeDoDia(dia: string) {
  const nome = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(paraUTC(dia));
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

export function dataCurta(dia: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(paraUTC(dia));
}

export function dataLonga(dia: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).format(paraUTC(dia));
}

export function dataPorExtenso(dia: string) {
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(paraUTC(dia));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function hora(h: string | null) {
  return h ? h.slice(0, 5) : null;
}
