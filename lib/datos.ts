import "server-only";
import { cache } from "react";
import { firmarFotos } from "@/lib/fotos";
import type { Item, ItemVista } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import type { Baja, BajaVista, MaterialAsignado, Motivo, Proyecto } from "@/lib/bajas";
import { aUbicacion, COLUMNAS_UBICACION, porNombre, porRuta } from "@/lib/ubicaciones";

/** Contadores de la franja: ítems, ubicaciones, para reponer, prestados y proyectos abiertos. */
export async function contadores() {
  const supabase = await createClient();
  const cuenta = { count: "exact", head: true } as const;

  const [items, ubicaciones, reponer, prestados, proyectos] = await Promise.all([
    supabase.from("items").select("id", cuenta).is("dado_de_baja_en", null),
    supabase.from("ubicaciones").select("id", cuenta),
    supabase.from("items").select("id", cuenta).eq("para_reponer", true),
    supabase.from("items").select("id", cuenta).is("dado_de_baja_en", null).not("prestado_a", "is", null),
    supabase.from("proyectos").select("id", cuenta).eq("estado", "abierto"),
  ]);

  const error = items.error ?? ubicaciones.error ?? reponer.error ?? prestados.error ?? proyectos.error;
  if (error) throw new Error(`No pude leer los contadores: ${error.message}`);

  return {
    items: items.count ?? 0,
    ubicaciones: ubicaciones.count ?? 0,
    reponer: reponer.count ?? 0,
    prestados: prestados.count ?? 0,
    proyectos: proyectos.count ?? 0,
  };
}

/**
 * Todas las ubicaciones con ruta y conteos, ordenadas por ruta. Alimenta el árbol y los selects.
 * Con cache(): el layout y la página la comparten en el mismo request (una sola consulta).
 */
export const todasLasUbicaciones = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("ubicaciones_con_ruta").select(COLUMNAS_UBICACION);
  if (error) throw new Error(`No pude leer las ubicaciones: ${error.message}`);
  return data.map(aUbicacion).sort(porRuta);
});

/** Ítems de una ubicación (o los que no tienen ubicación, si id es null), con sus fotos firmadas. */
export async function itemsDe(ubicacionId: string | null) {
  const supabase = await createClient();
  const q = supabase.from("items").select("*").is("dado_de_baja_en", null);
  const { data, error } = await (ubicacionId ? q.eq("ubicacion_id", ubicacionId) : q.is("ubicacion_id", null));
  if (error) throw new Error(`No pude leer los ítems: ${error.message}`);
  return conFotos(data.sort(porNombre));
}

/** Materiales que llegaron a su mínimo (cantidad <= stock_minimo). La columna ya excluye lo dado de baja. */
export async function itemsParaReponer() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").select("*").eq("para_reponer", true);
  if (error) throw new Error(`No pude leer la lista para reponer: ${error.message}`);
  return conFotos(data.sort(porNombre));
}

/** Ítems prestados, agrupables por persona (ordenados por a quién y después por nombre). */
export async function itemsPrestados() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .is("dado_de_baja_en", null)
    .not("prestado_a", "is", null);
  if (error) throw new Error(`No pude leer los prestados: ${error.message}`);
  const col = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  return conFotos(data.sort((a, b) => col.compare(a.prestado_a ?? "", b.prestado_a ?? "") || porNombre(a, b)));
}

/**
 * Búsqueda global con la rpc `buscar` (sin tildes ni mayúsculas, tolera errores de tipeo).
 * Devuelve las ubicaciones (como ids, para mostrarlas con sus conteos) y los ítems con sus fotos.
 */
export async function buscar(texto: string) {
  const q = texto.trim().slice(0, 100);
  if (!q) return { ubicacionIds: [] as string[], items: [] as ItemVista[] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("buscar", { texto: q });
  if (error) throw new Error(`No pude buscar: ${error.message}`);

  const ubicacionIds = data.filter((r) => r.tipo === "ubicacion").map((r) => r.id);
  const items = data.filter((r) => r.tipo === "item" && r.item).map((r) => r.item as unknown as Item);
  return { ubicacionIds, items: await conFotos(items) };
}

/** Agrega a cada ítem las signed URLs de su foto (miniatura y grande). */
export async function conFotos(items: Item[]): Promise<ItemVista[]> {
  const fotos = await firmarFotos(items.map((i) => i.foto_path));
  return items.map((i) => ({ ...i, foto: (i.foto_path && fotos.get(i.foto_path)) || null }));
}

// ---------------------------------------------------------------------------
// Proyectos y bajas
// ---------------------------------------------------------------------------

/** Proyectos (abiertos primero, después los finalizados más recientes) con cuántos materiales tienen. */
export async function listaProyectos() {
  const supabase = await createClient();
  const [p, m] = await Promise.all([
    supabase.from("proyectos").select("*"),
    supabase.from("proyecto_materiales").select("proyecto_id"),
  ]);
  if (p.error || m.error) throw new Error(`No pude leer los proyectos: ${(p.error ?? m.error)!.message}`);

  const cuantos = new Map<string, number>();
  for (const f of m.data) cuantos.set(f.proyecto_id, (cuantos.get(f.proyecto_id) ?? 0) + 1);
  const conCuenta = p.data.map((x) => ({ ...x, materiales: cuantos.get(x.id) ?? 0 }));
  return {
    abiertos: conCuenta.filter((x) => x.estado === "abierto").sort(porNombre),
    finalizados: conCuenta
      .filter((x) => x.estado === "finalizado")
      .sort((a, b) => (b.finalizado_en ?? "").localeCompare(a.finalizado_en ?? "")),
  };
}

/** Un proyecto con sus materiales asignados. null si no existe. */
export async function proyectoConMateriales(id: string) {
  const supabase = await createClient();
  const [p, m, b] = await Promise.all([
    supabase.from("proyectos").select("*").eq("id", id).maybeSingle(),
    supabase.from("proyecto_materiales").select("item_id, cantidad").eq("proyecto_id", id),
    supabase.from("bajas").select("item_id, cantidad").eq("proyecto_id", id),
  ]);
  if (p.error || m.error || b.error) {
    throw new Error(`No pude leer el proyecto: ${(p.error ?? m.error ?? b.error)!.message}`);
  }
  if (!p.data) return null;

  const ids = m.data.map((x) => x.item_id);
  const it = ids.length ? await supabase.from("items").select("*").in("id", ids) : { data: [] as Item[], error: null };
  if (it.error) throw new Error(`No pude leer los materiales del proyecto: ${it.error.message}`);

  const items = new Map((await conFotos(it.data)).map((i) => [i.id, i]));
  const descontado = new Map<string, number>();
  for (const x of b.data) if (x.item_id) descontado.set(x.item_id, (descontado.get(x.item_id) ?? 0) + Number(x.cantidad));

  const materiales: MaterialAsignado[] = m.data
    .filter((x) => items.has(x.item_id))
    .map((x) => ({
      item: items.get(x.item_id)!,
      asignado: Number(x.cantidad),
      descontado: descontado.get(x.item_id) ?? 0,
    }))
    .sort((a, b) => porNombre(a.item, b.item));

  return { proyecto: p.data as Proyecto, materiales };
}

/** Materiales activos para elegir en un proyecto (nombre, unidad, cuánto hay y dónde está). */
export async function materialesActivos() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .select("id, nombre, unidad, cantidad, ubicacion_id")
    .eq("tipo", "material")
    .is("dado_de_baja_en", null);
  if (error) throw new Error(`No pude leer los materiales: ${error.message}`);
  return data.map((x) => ({ ...x, cantidad: Number(x.cantidad) })).sort(porNombre);
}

export const LIMITE_HISTORIAL = 300;

/** Historial de bajas (las más nuevas primero), opcionalmente de un motivo o solo las totales. */
export async function historialBajas(filtro: { motivo?: Motivo; soloTotales?: boolean } = {}) {
  const supabase = await createClient();
  let q = supabase.from("bajas").select("*").order("creado_en", { ascending: false }).limit(LIMITE_HISTORIAL);
  if (filtro.motivo) q = q.eq("motivo", filtro.motivo);
  if (filtro.soloTotales) q = q.eq("tipo", "total");
  const { data, error } = await q;
  if (error) throw new Error(`No pude leer el historial de bajas: ${error.message}`);
  return conProyecto(data);
}

async function conProyecto(bajas: Baja[]): Promise<BajaVista[]> {
  const ids = [...new Set(bajas.map((b) => b.proyecto_id).filter((x): x is string => !!x))];
  if (!ids.length) return bajas.map((b) => ({ ...b, proyecto_nombre: null }));
  const supabase = await createClient();
  const { data, error } = await supabase.from("proyectos").select("id, nombre").in("id", ids);
  if (error) throw new Error(`No pude leer los proyectos: ${error.message}`);
  const nombre = new Map(data.map((p) => [p.id, p.nombre]));
  return bajas.map((b) => ({ ...b, proyecto_nombre: (b.proyecto_id && nombre.get(b.proyecto_id)) || null }));
}
