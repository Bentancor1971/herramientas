import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { aUbicacion, COLUMNAS_UBICACION, porRuta } from "@/lib/ubicaciones";
import { esc, qrSvg, urlUbicacion } from "@/lib/qr";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Máximo de etiquetas por pedido (10 hojas A4). */
const MAX = 240;
/** Etiquetas por hoja A4 (3 × 8). */
const POR_HOJA = 24;

/**
 * Hoja de etiquetas lista para imprimir (A4, 3 columnas × 8 filas, QR en SVG).
 * GET /api/hoja/[id]   → esa ubicación y todo lo que tiene adentro
 * GET /api/hoja/todas  → todas las ubicaciones
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const todas = id === "todas";
  if (!todas && !z.guid().safeParse(id).success) return NextResponse.json({ error: "Id inválido" }, { status: 400 });

  const supabase = await createClient();
  let q = supabase.from("ubicaciones_con_ruta").select(COLUMNAS_UBICACION);
  if (!todas) q = q.contains("ruta_ids", [id]);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const lista = data.map(aUbicacion).sort(porRuta).slice(0, MAX);
  if (!lista.length) return NextResponse.json({ error: "Esa ubicación no existe" }, { status: 404 });

  const titulo = todas ? "Todas las ubicaciones" : lista.find((u) => u.id === id)!.nombre;
  const [etiquetas, fuente] = await Promise.all([
    Promise.all(
      lista.map(async (u) => {
        const padres = u.ruta_nombres.slice(0, -1).join(" › ") || "Espacio principal";
        return `<div class="et">
  <div class="qr">${await qrSvg(urlUbicacion(u.id))}</div>
  <div class="tx">
    <span class="cinta">${esc(u.nombre)}</span>
    <span class="ruta">${esc(padres)}</span>
    <span class="pie">Escaneá para ver qué hay adentro</span>
  </div>
</div>`;
      }),
    ),
    readFile(join(process.cwd(), "app", "fonts", "Archivo-latin-variable.woff2")),
  ]);

  // Una <main class="hoja"> por cada A4.
  const hojas = Array.from(
    { length: Math.ceil(etiquetas.length / POR_HOJA) },
    (_, i) => `<main class="hoja">${etiquetas.slice(i * POR_HOJA, (i + 1) * POR_HOJA).join("\n")}</main>`,
  );

  const html = `<!doctype html>
<html lang="es-UY">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Etiquetas · ${esc(titulo)}</title>
<style>
@font-face{font-family:"Archivo";font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fuente.toString("base64")}) format("woff2")}
*{box-sizing:border-box}
html{background:#e9e8e3}
body{margin:0;font-family:"Archivo",Arial,sans-serif;color:#16181b}
.barra{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;padding:12px 16px;background:#ffc400}
.barra b{font-size:18px;font-stretch:80%;font-weight:800}
.barra span{font-size:14px}
.barra button{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:#16181b;color:#ffc400;font:700 16px "Archivo",Arial,sans-serif;cursor:pointer}
.hoja{width:210mm;height:297mm;margin:16px auto;padding:10mm 8.5mm;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.15);
  display:grid;grid-template-columns:repeat(3,64.33mm);grid-auto-rows:34.6mm}
.et{display:flex;gap:2.5mm;align-items:center;padding:2.5mm;border:.2mm dashed #c9c8c2;break-inside:avoid;overflow:hidden}
.qr{flex:0 0 25mm;width:25mm;height:25mm}
.qr svg{display:block;width:100%;height:100%}
.tx{display:flex;flex-direction:column;gap:1.2mm;min-width:0;flex:1;height:100%;justify-content:center}
.cinta{align-self:flex-start;max-width:100%;background:#16181b;color:#fff;font-weight:800;font-stretch:80%;font-size:4.1mm;line-height:1.15;
  padding:.6mm 1.6mm .8mm;border-radius:.8mm;box-shadow:inset 0 -.5mm 0 rgba(0,0,0,.3);
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;
  print-color-adjust:exact;-webkit-print-color-adjust:exact}
.ruta{font-size:2.6mm;line-height:1.25;color:#444;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pie{font-size:2.1mm;color:#777}
@page{size:A4;margin:0}
@media print{
  html{background:#fff}
  .barra{display:none}
  .hoja{margin:0;box-shadow:none;break-after:page}
  .hoja:last-child{break-after:auto}
}
</style>
</head>
<body>
<div class="barra">
  <div><b>${esc(titulo)}</b> <span>· ${lista.length} ${lista.length === 1 ? "etiqueta" : "etiquetas"} · A4, 3 columnas. Imprimí al 100 % (sin "ajustar a la página").</span></div>
  <button type="button" onclick="window.print()">Imprimir</button>
</div>
${hojas.join("\n")}
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}
