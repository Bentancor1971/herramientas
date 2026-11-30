"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Item } from "@/lib/items";
import { Id, itemDesdeForm, ItemSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

const refrescar = () => revalidatePath("/", "layout");

export async function crearItem(formData: FormData): Promise<Resultado<{ id: string }>> {
  const parsed = itemDesdeForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("items").insert(parsed.data).select("id").single();
  if (error) return { ok: false, error: `No pude guardar el ítem: ${error.message}` };

  refrescar();
  return { ok: true, data: { id: data.id } };
}

export async function editarItem(id: string, formData: FormData): Promise<Resultado> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };
  const parsed = itemDesdeForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("items").update(parsed.data).eq("id", id).select("id");
  if (error) return { ok: false, error: `No pude guardar: ${error.message}` };
  if (!data.length) return { ok: false, error: "Ese ítem ya no existe" };

  refrescar();
  return { ok: true, data: undefined };
}

/** Botones − / +: suma en la base (atómico) y devuelve la cantidad nueva. */
export async function sumarCantidad(id: string, delta: number): Promise<Resultado<{ cantidad: number }>> {
  if (!Id.safeParse(id).success || !Number.isFinite(delta)) return { ok: false, error: "Datos inválidos" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sumar_cantidad", { p_id: id, p_delta: delta });
  if (error) return { ok: false, error: error.message };

  refrescar();
  return { ok: true, data: { cantidad: data } };
}

const Persona = z.string().trim().min(1).max(80).nullable();

/** Marca un ítem como devuelto (o, para deshacer, lo vuelve a poner como prestado a esa persona). */
export async function cambiarPrestado(id: string, prestadoA: string | null): Promise<Resultado> {
  const persona = Persona.safeParse(prestadoA);
  if (!Id.safeParse(id).success || !persona.success) return { ok: false, error: "Datos inválidos" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("items")
    .update({ prestado_a: persona.data })
    .eq("id", id)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data.length) return { ok: false, error: "Ese ítem ya no existe" };

  refrescar();
  return { ok: true, data: undefined };
}

/** Borra el ítem y devuelve la fila completa para poder deshacer. La foto se borra después (ver purgarFotos). */
export async function borrarItem(id: string): Promise<Resultado<{ item: Item }>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("items").delete().eq("id", id).select("*").maybeSingle();
  if (error) return { ok: false, error: `No pude eliminarlo: ${error.message}` };
  if (!data) return { ok: false, error: "Ese ítem ya no existe" };

  refrescar();
  return { ok: true, data: { item: data } };
}

const Restaurable = z.object({
  id: Id,
  foto_path: z.string().nullable(),
  creado_en: z.string(),
});

/** Deshacer: vuelve a insertar el ítem con el mismo id (y la misma foto). */
export async function restaurarItem(item: Item): Promise<Resultado> {
  const base = Restaurable.safeParse(item);
  const datos = ItemSchema.safeParse(item);
  if (!base.success || !datos.success) return { ok: false, error: "No hay nada para restaurar" };

  const supabase = await createClient();

  // Si su ubicación se borró mientras tanto, queda sin ubicación.
  let ubicacion_id = datos.data.ubicacion_id;
  if (ubicacion_id) {
    const { data } = await supabase.from("ubicaciones").select("id").eq("id", ubicacion_id).maybeSingle();
    if (!data) ubicacion_id = null;
  }

  const { error } = await supabase.from("items").insert({ ...datos.data, ...base.data, ubicacion_id });
  if (error) return { ok: false, error: `No pude deshacer: ${error.message}` };

  refrescar();
  return { ok: true, data: undefined };
}
