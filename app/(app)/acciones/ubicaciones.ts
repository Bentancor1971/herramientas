"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Json } from "@/lib/database.types";
import { Id } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

const UbicacionSchema = z.object({
  nombre: z.string().trim().min(1, "Poné un nombre").max(120, "El nombre es muy largo (máx. 120)"),
  padre_id: z.preprocess((v) => (v === "" || v == null ? null : v), Id.nullable()),
});

/** Todo cambio de ubicaciones afecta el árbol, los contadores y las páginas: se revalida todo. */
function refrescar() {
  revalidatePath("/", "layout");
}

function datos(formData: FormData) {
  return UbicacionSchema.safeParse({
    nombre: formData.get("nombre"),
    padre_id: formData.get("padre_id"),
  });
}

export async function crearUbicacion(formData: FormData): Promise<Resultado<{ id: string }>> {
  const parsed = datos(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("ubicaciones").insert(parsed.data).select("id").single();
  if (error) return { ok: false, error: `No pude crear la ubicación: ${error.message}` };

  refrescar();
  return { ok: true, data: { id: data.id } };
}

export async function editarUbicacion(id: string, formData: FormData): Promise<Resultado> {
  const parsedId = Id.safeParse(id);
  const parsed = datos(formData);
  if (!parsedId.success) return { ok: false, error: "Id inválido" };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: actual, error: errLeer } = await supabase
    .from("ubicaciones")
    .select("padre_id")
    .eq("id", id)
    .maybeSingle();
  if (errLeer) return { ok: false, error: errLeer.message };
  if (!actual) return { ok: false, error: "Esa ubicación ya no existe" };

  // Mover va primero: si es un ciclo, la rpc lo rechaza y no se cambia nada más.
  if (actual.padre_id !== parsed.data.padre_id) {
    const { error } = await supabase.rpc("mover_ubicacion", {
      p_id: id,
      // Los tipos generados no saben que el parámetro acepta null.
      p_nuevo_padre: parsed.data.padre_id as string,
    });
    if (error) return { ok: false, error: error.message };
  }

  const { error } = await supabase.from("ubicaciones").update({ nombre: parsed.data.nombre }).eq("id", id);
  if (error) return { ok: false, error: `No pude guardar: ${error.message}` };

  refrescar();
  return { ok: true, data: undefined };
}

/** Borra la ubicación y pasa lo de adentro al padre. Devuelve la "foto" para poder deshacer. */
export async function borrarUbicacion(id: string): Promise<Resultado<{ snapshot: Json; padreId: string | null }>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("borrar_ubicacion", { p_id: id });
  if (error) return { ok: false, error: error.message };

  // Sin revalidar acá: si no, la página de la ubicación borrada se re-renderiza (404) antes de
  // que el cliente navegue al padre. El cliente hace router.push(padre) + router.refresh().
  const padreId = (data as { ubicacion?: { padre_id?: string | null } })?.ubicacion?.padre_id ?? null;
  return { ok: true, data: { snapshot: data, padreId } };
}

export async function restaurarUbicacion(snapshot: Json): Promise<Resultado<{ id: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("restaurar_ubicacion", { p_snapshot: snapshot });
  if (error) return { ok: false, error: `No pude deshacer: ${error.message}` };

  refrescar();
  return { ok: true, data: { id: data } };
}

/**
 * Convierte la ubicación en un ítem (mismo nombre y foto) dentro de su ubicación padre.
 * Lo que tenía adentro pasa al padre, igual que al eliminarla. Devuelve la "foto" para deshacer.
 */
export async function convertirEnItem(
  id: string,
  tipo: string,
): Promise<Resultado<{ snapshot: Json; padreId: string | null }>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };
  const t = z.enum(["herramienta", "material"]).safeParse(tipo);
  if (!t.success) return { ok: false, error: "Elegí herramienta o material" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("convertir_en_item", { p_id: id, p_tipo: t.data });
  if (error) return { ok: false, error: `No pude convertirla: ${error.message}` };

  // Igual que al borrar: sin revalidar acá; el cliente navega al padre y refresca.
  const padreId = (data as { ubicacion?: { padre_id?: string | null } })?.ubicacion?.padre_id ?? null;
  return { ok: true, data: { snapshot: data, padreId } };
}

/** Deshace convertirEnItem: saca el ítem y vuelve a poner la ubicación como estaba. */
export async function deshacerConvertirEnItem(snapshot: Json): Promise<Resultado> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("deshacer_convertir_en_item", { p_snapshot: snapshot });
  if (error) return { ok: false, error: `No pude deshacer: ${error.message}` };

  refrescar();
  return { ok: true, data: undefined };
}
