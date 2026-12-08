// Tema do app: salvo no aparelho (localStorage). "auto" segue o sistema.
export type Tema = "auto" | "claro" | "escuro";
export const CHAVE_TEMA = "tema";

// Roda antes da página aparecer (no <head>) para não piscar branco no modo escuro.
export const SCRIPT_TEMA = `(function(){try{
var k=${JSON.stringify(CHAVE_TEMA)},m=window.matchMedia("(prefers-color-scheme: dark)");
function ap(){var t=localStorage.getItem(k)||"auto";var e=t==="escuro"||(t==="auto"&&m.matches);
document.documentElement.dataset.tema=e?"escuro":"claro";
var c=document.querySelector('meta[name="theme-color"]');if(c)c.content=e?"#0b1220":"#2563eb";}
ap();m.addEventListener("change",ap);window.__aplicarTema=ap;
}catch(_){}})();`;
