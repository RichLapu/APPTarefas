import {
  CookingPot,
  PawPrint,
  Pin,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

// Ícone de linha de cada categoria (no lugar dos emojis) e um tom próprio.
const ICONES: Record<string, { Icone: LucideIcon; tom: string }> = {
  limpeza: { Icone: Sparkles, tom: "text-sky-600 bg-sky-50" },
  cozinha: { Icone: CookingPot, tom: "text-orange-600 bg-orange-50" },
  roupas: { Icone: Shirt, tom: "text-slate-700 bg-slate-100" },
  compras: { Icone: ShoppingBasket, tom: "text-amber-600 bg-amber-50" },
  pets: { Icone: PawPrint, tom: "text-rose-600 bg-red-50" },
  jardim: { Icone: Sprout, tom: "text-emerald-600 bg-emerald-50" },
  contas: { Icone: Wallet, tom: "text-teal-600 bg-teal-50" },
  manutencao: { Icone: Wrench, tom: "text-slate-600 bg-slate-100" },
  geral: { Icone: Pin, tom: "text-slate-600 bg-slate-100" },
};

export function IconeCategoria({ id, tamanho = 18, comFundo = false, className = "" }: { id: string; tamanho?: number; comFundo?: boolean; className?: string }) {
  const { Icone, tom } = ICONES[id] ?? ICONES.geral;
  if (!comFundo) return <Icone size={tamanho} strokeWidth={1.75} className={`shrink-0 ${tom.split(" ")[0]} ${className}`} aria-hidden />;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${tom} ${className}`} style={{ width: tamanho * 2, height: tamanho * 2 }} aria-hidden>
      <Icone size={tamanho} strokeWidth={1.75} />
    </span>
  );
}
