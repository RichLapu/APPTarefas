import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function Privacidade() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <Link href="/" className="text-sm text-indigo-600">← Voltar</Link>
      <h1 className="text-2xl font-bold">Política de Privacidade</h1>
      <p className="text-slate-600">
        A política completa, de acordo com a LGPD, será publicada antes do lançamento do app.
      </p>
    </main>
  );
}
