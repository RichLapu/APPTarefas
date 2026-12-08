// Gera os PNGs do PWA a partir de public/icons/icon.svg  (uso: node scripts/gerar-icones.mjs)
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync("public/icons/icon.svg", "utf8");

// Quadrado cheio, sem cantos arredondados: o iOS e o Android aplicam a máscara deles.
const cheio = svg.replace(/(<rect id="bg"[^>]*?) rx="\d+"/, "$1");
// Maskable: símbolo dentro da "zona segura" (80% do centro) do Android.
const maskable = cheio.replace('<g id="simbolo">', '<g id="simbolo" transform="translate(51.2 51.2) scale(0.8)">');
// Badge das notificações: silhueta branca da casa com o check vazado.
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <mask id="m"><rect width="512" height="512" fill="#fff"/>
    <path d="m198 300 40 40 78-86" fill="none" stroke="#000" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/></mask>
  <path d="M256 132 384 236V376H128V236Z" fill="#fff" stroke="#fff" stroke-width="44" stroke-linejoin="round" mask="url(#m)"/>
</svg>`;

const saidas = [
  ["icon-192.png", 192, svg],
  ["icon-512.png", 512, svg],
  ["apple-touch-icon.png", 180, cheio],
  ["maskable-512.png", 512, maskable],
  ["badge-96.png", 96, badge],
];

for (const [nome, tamanho, fonte] of saidas) {
  await sharp(Buffer.from(fonte)).resize(tamanho, tamanho).png().toFile(`public/icons/${nome}`);
  console.log("ok", nome);
}
