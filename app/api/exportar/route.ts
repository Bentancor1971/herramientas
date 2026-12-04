import { NextResponse } from "next/server";
import { hoy, VERSION_COPIA } from "@/lib/copia";
import { firmarFotos } from "@/lib/fotos";
import { textoCategoria, textoEstado } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import { aUbicacion, porRuta } from "@/lib/ubicaciones";

export const runtime = "nodejs";

/**
 * GET /api/exportar?formato=csv          → inventario en CSV (para Excel / Google Sheets)
 * GET /api/exportar?formato=json         → copia de seguridad (sin fotos)
 * GET /api/exportar?formato=json&urls=1  → igual + URL firmada de cada foto (el navegador las baja
 *                                          y las mete en el archivo: así no se pasa del límite de
 *                                          4,5 MB por respuesta de Vercel)
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const formato = params.get("formato");
  if (formato !== "csv" && formato !== "json") {
    return NextResponse.json({ error: "Formato: csv o json" }, { status: 400 });
  }

  const supabase = await createClient();
  const [ub, it, pr, pm, bj] = await Promise.all([
    supabase
      .from("ubicaciones_con_ruta")
      .select(
        "id, nombre, padre_id, foto_path, ruta, ruta_ids, ruta_nombres, profundidad, sububicaciones, items_directos, items_total, creado_en",
      ),
    supabase.from("items").select("*"),
    supabase.from("proyectos").select("id, nombre, notas, estado, finalizado_en, creado_en"),
    supabase.from("proyecto_materiales").select("proyecto_id, item_id, cantidad, creado_en"),
    supabase
      .from("bajas")
      .select("id, item_id, item_nombre, unidad, tipo, cantidad, motivo, nota, proyecto_id, creado_en")
      .order("creado_en"),
  ]);
  if (ub.error || it.error || pr.error || pm.error || bj.error) {
    const error = ub.error ?? it.error ?? pr.error ?? pm.error ?? bj.error;
    return NextResponse.json({ error: error!.message }, { status: 500 });
  }
  const ubicaciones = ub.data.map((u) => ({ ...aUbicacion(u), creado_en: u.creado_en })).sort(porRuta);
  const col = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  const items = it.data.sort((a, b) => col.compare(a.nombre, b.nombre));

  if (formato === "csv") {
    const ruta = new Map(ubicaciones.map((u) => [u.id, u.ruta]));
    // Excel en castellano espera ";" como separador y coma decimal. El BOM hace que respete las tildes.
    const celda = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const num = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
    const filas = [
      ["Nombre", "Tipo", "Cantidad", "Unidad", "Mínimo", "Categoría", "Estado", "Ubicación", "Prestado a", "Prestado desde", "Notas"],
      // El CSV es el inventario actual: lo dado de baja no va (está en la copia JSON y en /bajas).
      ...items.filter((i) => !i.dado_de_baja_en).map((i) => [
        i.nombre,
        i.tipo,
        num(i.cantidad),
        i.unidad,
        num(i.stock_minimo),
        textoCategoria(i.categoria),
        textoEstado(i.estado),
        i.ubicacion_id ? ruta.get(i.ubicacion_id) : "Sin ubicación",
        i.prestado_a,
        i.prestado_desde ? i.prestado_desde.split("-").reverse().join("/") : "",
        i.notas,
      ]),
    ];
    const csv = "﻿" + filas.map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n";
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="taller-inventario-${hoy()}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const conUrls = params.get("urls") === "1";
  const fotos = conUrls ? await firmarFotos([...ubicaciones, ...items].map((f) => f.foto_path)) : new Map();
  const url = (path: string | null) => (path && fotos.get(path)?.grande) || undefined;

  const copia = {
    app: "taller",
    version: VERSION_COPIA,
    exportado_en: new Date().toISOString(),
    ubicaciones: ubicaciones.map((u) => ({
      id: u.id,
      nombre: u.nombre,
      padre_id: u.padre_id,
      ruta: u.ruta, // informativo (al importar se recalcula)
      creado_en: u.creado_en,
      ...(conUrls ? { foto_url: url(u.foto_path) } : {}),
    })),
    items: items.map((i) => ({
      id: i.id,
      nombre: i.nombre,
      tipo: i.tipo,
      cantidad: i.cantidad,
      unidad: i.unidad,
      stock_minimo: i.stock_minimo,
      ubicacion_id: i.ubicacion_id,
      prestado_a: i.prestado_a,
      prestado_desde: i.prestado_desde,
      categoria: i.categoria,
      estado: i.estado,
      notas: i.notas,
      creado_en: i.creado_en,
      dado_de_baja_en: i.dado_de_baja_en,
      ...(conUrls ? { foto_url: url(i.foto_path) } : {}),
    })),
    proyectos: pr.data,
    proyecto_materiales: pm.data,
    bajas: bj.data,
  };

  return new NextResponse(JSON.stringify(copia, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="taller-copia-${hoy()}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
