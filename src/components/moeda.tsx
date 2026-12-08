// Moedinha desenhada em CSS (o emoji 🪙 não existe em aparelhos mais antigos, como o Windows 10).
export function Moeda({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-[0.9em] shrink-0 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 align-[-0.1em] ring-1 ring-amber-700/40 ${className}`}
    />
  );
}
