// Catálogo do avatar. Os níveis mínimos espelham private.avatar_item_level no banco.

export type AvatarDados = {
  emoji?: string;
  color?: string;
  accessory?: string;
  frame?: string;
  photo_url?: string;
  use_photo?: boolean;
};

export const ROSTOS = [
  "😀", "😎", "🤓", "🥳", "😇", "🤠", "🧐", "😴",
  "🧑", "👩", "👨", "👧", "👦", "🧔", "👵", "👴",
  "🐶", "🐱", "🦊", "🐼", "🐨", "🐸", "🦁", "🐵",
];

export const CORES = [
  "#dbeafe", "#e0e7ff", "#ede9fe", "#fce7f3", "#ffe4e6",
  "#ffedd5", "#fef3c7", "#dcfce7", "#ccfbf1", "#e2e8f0",
];

export const ACESSORIOS = [
  { id: "laco", nome: "Laço", emoji: "🎀", nivel: 2 },
  { id: "bone", nome: "Boné", emoji: "🧢", nivel: 3 },
  { id: "oculos", nome: "Óculos", emoji: "🕶️", nivel: 4 },
  { id: "fone", nome: "Fone", emoji: "🎧", nivel: 5 },
  { id: "cartola", nome: "Cartola", emoji: "🎩", nivel: 6 },
  { id: "flor", nome: "Flor", emoji: "🌸", nivel: 7 },
  { id: "estrela", nome: "Estrela", emoji: "⭐", nivel: 8 },
  { id: "coroa", nome: "Coroa", emoji: "👑", nivel: 10 },
  { id: "chama", nome: "Chama", emoji: "🔥", nivel: 12 },
  { id: "diamante", nome: "Diamante", emoji: "💎", nivel: 15 },
] as const;

export const MOLDURAS = [
  { id: "bronze", nome: "Bronze", nivel: 3, estilo: "linear-gradient(135deg,#f3c79b,#b06a2c)" },
  { id: "prata", nome: "Prata", nivel: 6, estilo: "linear-gradient(135deg,#f8fafc,#94a3b8)" },
  { id: "ouro", nome: "Ouro", nivel: 9, estilo: "linear-gradient(135deg,#fde68a,#d97706)" },
  { id: "arco_iris", nome: "Arco-íris", nivel: 13, estilo: "conic-gradient(#f43f5e,#f59e0b,#22c55e,#3b82f6,#a855f7,#f43f5e)" },
] as const;

export function acessorio(id?: string) {
  return ACESSORIOS.find((a) => a.id === id);
}

export function moldura(id?: string) {
  return MOLDURAS.find((m) => m.id === id);
}
