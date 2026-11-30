// Genera los íconos de la app (PWA, favicon, Apple) a partir de un SVG.
// Uso: node scripts/generar-iconos.mjs
// Diseño: fondo amarillo seguridad + cinta de rotuladora grafito con una "T" blanca.
// Se dibuja con rectángulos (sin texto) para no depender de fuentes instaladas.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const AMARILLO = "#FFC400";
const GRAFITO = "#16181B";

/** @param {{ redondeado: boolean, escalaCinta?: number }} o */
function svg({ redondeado, escalaCinta = 1 }) {
  const s = escalaCinta;
  const cx = 256, cy = 256;
  const w = 330 * s, h = 190 * s;
  const x = cx - w / 2, y = cy - h / 2;
  const barra = { w: 150 * s, h: 34 * s };
  const palo = { w: 36 * s, h: 118 * s };
  const top = cy - (barra.h + palo.h - 10 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" ${redondeado ? 'rx="112"' : ""} fill="${AMARILLO}"/>
  <clipPath id="cinta"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${22 * s}"/></clipPath>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${22 * s}" fill="${GRAFITO}"/>
  <rect x="${x}" y="${y + h - 14 * s}" width="${w}" height="${14 * s}" fill="#000" opacity=".28" clip-path="url(#cinta)"/>
  <rect x="${cx - barra.w / 2}" y="${top}" width="${barra.w}" height="${barra.h}" rx="${4 * s}" fill="#fff"/>
  <rect x="${cx - palo.w / 2}" y="${top + barra.h - 10 * s}" width="${palo.w}" height="${palo.h}" rx="${4 * s}" fill="#fff"/>
</svg>`;
}

await mkdir("public/icons", { recursive: true });

const png = (src, tam, destino) => sharp(Buffer.from(src)).resize(tam, tam).png().toFile(destino);

// Ícono común (esquinas redondeadas) y "maskable" (a sangre, la cinta más chica para la zona segura).
await png(svg({ redondeado: true }), 192, "public/icons/icon-192.png");
await png(svg({ redondeado: true }), 512, "public/icons/icon-512.png");
await png(svg({ redondeado: false, escalaCinta: 0.78 }), 512, "public/icons/icon-maskable-512.png");
// Apple (iOS redondea solo) y favicon.
await png(svg({ redondeado: false }), 180, "app/apple-icon.png");
await writeFile("app/icon.svg", svg({ redondeado: true }));

console.log("Íconos generados en public/icons/ y app/ (icon.svg, apple-icon.png)");
