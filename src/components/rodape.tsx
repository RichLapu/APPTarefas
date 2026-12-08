// Rodapé com os créditos, em todas as telas.
export function Rodape({ className = "" }: { className?: string }) {
  return (
    <footer className={`px-4 py-4 text-center text-xs leading-relaxed text-slate-400 ${className}`}>
      © Todos os direitos reservados.{" "}
      <span className="whitespace-nowrap">Criado e Desenvolvido por: Richard Lapuente</span>
    </footer>
  );
}
