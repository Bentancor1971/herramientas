"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Json } from "@/lib/database.types";
import { type Item, VALORES_CATEGORIA, VALORES_ESTADO } from "@/lib/items";
import { FechaOpcional, Id } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

/** Cambios en bloque: varios ítems o ubicaciones de una vez, todo o nada, con deshacer. */

const MAX = 500;
const refrescar = () => revalidatePath("/", "layout");

const Ids = z
  .array(Id)
  .min(1, "No elegiste nada")
  .max(MAX, `Se pueden cambiar hasta ${MAX} a la vez`)
  .transform((ids) => [...new Set(ids)]);

const CambiosItems = z.object({
  ubicacion_id: Id.nullable().optional(),
  prestado_a: z
    .string()
    .trim()
    .max(80, "El nombre de a quién se lo prestaste es muy largo")
    .transform((s) => s || null)
    .nullable()
    .optional(),
  prestado_desde: FechaOpcional.optional(),
  tipo: z.enum(["herramienta", "material"]).optional(),
  categoria: z.enum(VALORES_CATEGORIA).nullable().optional(),
  estado: z.enum(VALORES_ESTADO).nullable().optional(),
});
export type CambiosItems = z.input<typeof CambiosItems>;

/** Lo que la rpc puede cambiar (y lo que se guarda para deshacer). */
const CLAVES = ["ubicacion_id", "prestado_a", "prestado_desde", "tipo", "categoria", "estado", "stock_minimo"] as const;

const Antes = z
  .array(z.looseObject({ id: Id }))
  .min(1)
  .max(MAX);

function primerError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Datos inválidos";
}

/** Aplica los mismos cambios a varios ítems. Devuelve cómo estaban, para deshacer. */
export async function cambiarItems(
  ids: string[],
  cambios: CambiosItems,
): Promise<Resultado<{ antes: Json; cantidad: number }>> {
  const pIds = Ids.safeParse(ids);
  if (!pIds.success) return { ok: false, error: primerError(pIds.error) };
  const pc = CambiosItems.safeParse(cambios);
  if (!pc.success) return { ok: false, error: primerError(pc.error) };

  const fila: Record<string, Json> = {};
  for (const [k, v] of Object.entries(pc.data)) if (v !== undefined) fila[k] = v;
  if (!Object.keys(fila).length) return { ok: false, error: "No elegiste ningún cambio" };
  // Igual que en la ficha: el mínimo es solo de materiales, y sin persona no hay fecha de préstamo.
  if (fila.tipo === "herramienta") fila.stock_minimo = null;
  if ("prestado_a" in fila && fila.prestado_a === null) fila.prestado_desde = null;

  const supabase = await createClient();

  if (pc.data.ubicacion_id) {
    const { data } = await supabase.from("ubicaciones").select("id").eq("id", pc.data.ubicacion_id).maybeSingle();
    if (!data) return { ok: false, error: "Esa ubicación ya no existe" };
  }

  const { data, error } = await supabase.rpc("actualizar_items", {
    p_filas: pIds.data.map((id) => ({ id, ...fila })),
  });
  if (error) return { ok: false, error: `No pude guardar: ${error.message}` };
  const cantidad = Array.isArray(data) ? data.length : 0;
  if (!cantidad) return { ok: false, error: "Esos ítems ya no existen" };

  refrescar();
  return { ok: true, data: { antes: data, cantidad } };
}

/** Deshace cambiarItems con lo que devolvió: cada ítem vuelve a como estaba. */
export async function deshacerCambioItems(antes: Json): Promise<Resultado> {
  const p = Antes.safeParse(antes);
  if (!p.success) return { ok: false, error: "No hay nada para deshacer" };

  const filas = p.data.map((f) => {
    const fila: Record<string, unknown> = { id: f.id };
    for (const k of CLAVES) if (k in f) fila[k] = f[k];
    return fila;
  });

  const supabase = await createClient();
  const { error } = await supabase.rpc("actualizar_items", { p_filas: filas as Json });
  if (error) return { ok: false, error: `No pude deshacer: ${error.message}` };

  refrescar();
  return { ok: true, data: undefined };
}

/** Borra varios ítems y devuelve las filas completas para poder deshacer (con restaurarItems). */
export async function eliminarItems(ids: string[]): Promise<Resultado<{ items: Item[] }>> {
  const pIds = Ids.safeParse(ids);
  if (!pIds.success) return { ok: false, error: primerError(pIds.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.from("items").delete().in("id", pIds.data).select("*");
  if (error) return { ok: false, error: `No pude eliminarlos: ${error.message}` };
  if (!data.length) return { ok: false, error: "Esos ítems ya no existen" };

  refrescar();
  return { ok: true, data: { items: data } };
}

/** Personas a las que ya les prestaste algo (para sugerir al escribir). */
export async function personasConPrestamos(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("items").select("prestado_a").not("prestado_a", "is", null).limit(2000);
  const col = new Intl.Collator("es", { sensitivity: "base" });
  return [...new Set((data ?? []).map((d) => d.prestado_a as string))].sort(col.compare);
}

const Padres = z
  .array(z.object({ id: Id, padre_id: Id.nullable() }))
  .min(1)
  .max(MAX);

/** Mete varias ubicaciones adentro de otra (o las deja como espacios principales). */
export async function moverUbicaciones(
  ids: string[],
  padreId: string | null,
): Promise<Resultado<{ antes: Json; cantidad: number }>> {
  const pIds = Ids.safeParse(ids);
  if (!pIds.success) return { ok: false, error: primerError(pIds.error) };
  const pPadre = Id.nullable().safeParse(padreId);
  if (!pPadre.success) return { ok: false, error: "Elegí adónde van" };
  if (pPadre.data && pIds.data.includes(pPadre.data)) {
    return { ok: false, error: "Una ubicación no puede ir adentro de sí misma" };
  }

  const supabase = await createClient();
  if (pPadre.data) {
    const { data } = await supabase.from("ubicaciones").select("id").eq("id", pPadre.data).maybeSingle();
    if (!data) return { ok: false, error: "Esa ubicación ya no existe" };
  }

  const { data, error } = await supabase.rpc("mover_ubicaciones", {
    p_filas: pIds.data.map((id) => ({ id, padre_id: pPadre.data })),
  });
  if (error) return { ok: false, error: error.message };
  const cantidad = Array.isArray(data) ? data.length : 0;
  if (!cantidad) return { ok: false, error: "Esas ubicaciones ya no existen" };

  refrescar();
  return { ok: true, data: { antes: data, cantidad } };
}

/** Deshace moverUbicaciones: cada una vuelve a su lugar anterior. */
export async function deshacerMoverUbicaciones(antes: Json): Promise<Resultado> {
  const p = Padres.safeParse(antes);
  if (!p.success) return { ok: false, error: "No hay nada para deshacer" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("mover_ubicaciones", { p_filas: p.data });
  if (error) return { ok: false, error: `No pude deshacer: ${error.message}` };

  refrescar();
  return { ok: true, data: undefined };
}
