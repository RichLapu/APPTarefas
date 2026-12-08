// Gera os PNGs do PWA a partir de public/icons/icon.svg  (uso: node scripts/gerar-icones.mjs)
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync("public/icons/icon.svg");
const saidas = [
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["apple-touch-icon.png", 180, 0],
  ["maskable-512.png", 512, 0.12], // margem de segurança para ícones "maskable" do Android
];

for (const [nome, tamanho, margem] of saidas) {
  const interno = Math.round(tamanho * (1 - margem * 2));
  const img = await sharp(svg).resize(interno, interno).png().toBuffer();
  await sharp({ create: { width: tamanho, height: tamanho, channels: 4, background: margem ? "#4f46e5" : { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: img, gravity: "center" }])
    .png()
    .toFile(`public/icons/${nome}`);
  console.log("ok", nome);
}
