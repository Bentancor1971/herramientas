"use server";

import { revalidatePath } from "next/cache";
import type { ResumenFinalizar } from "@/lib/bajas";
import { CantidadAsignada, Id, proyectoDesdeForm } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

const refrescar = () => revalidatePath("/", "layout");

export async function crearProyecto(formData: FormData): Promise<Resultado<{ id: string }>> {
  const parsed = proyectoDesdeForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("proyectos").insert(parsed.data).select("id").single();
  if (error) return { ok: false, error: `No pude crear el proyecto: ${error.message}` };

  refrescar();
  return { ok: true, data: { id: data.id } };
}

export async function editarProyecto(id: string, formData: FormData): Promise<Resultado> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };
  const parsed = proyectoDesdeForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.from("proyectos").update(parsed.data).eq("id", id).select("id");
  if (error) return { ok: false, error: `No pude guardar: ${error.message}` };
  if (!data.length) return { ok: false, error: "Ese proyecto ya no existe" };

  refrescar();
  return { ok: true, data: undefined };
}

/** Borra el proyecto y su lista de materiales. Lo que ya se descontó queda descontado (y en el historial). */
export async function borrarProyecto(id: string): Promise<Resultado> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { data, error } = await supabase.from("proyectos").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: `No pude eliminarlo: ${error.message}` };
  if (!data.length) return { ok: false, error: "Ese proyecto ya no existe" };

  refrescar();
  return { ok: true, data: undefined };
}

/**
 * Asigna un material a un proyecto abierto. Con `sumar`, suma a lo que ya tenía asignado;
 * sin `sumar`, fija la cantidad (0 lo quita). Devuelve la cantidad asignada que quedó.
 */
export async function fijarMaterial(
  proyectoId: string,
  itemId: string,
  cantidad: unknown,
  sumar = false,
): Promise<Resultado<{ cantidad: number }>> {
  if (!Id.safeParse(proyectoId).success || !Id.safeParse(itemId).success) return { ok: false, error: "Id inválido" };
  const n = CantidadAsignada.safeParse(cantidad);
  if (!n.success) return { ok: false, error: n.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fijar_material", {
    p_proyecto: proyectoId,
    p_item: itemId,
    p_cantidad: n.data,
    p_sumar: sumar,
  });
  if (error) return { ok: false, error: error.message };

  refrescar();
  return { ok: true, data: { cantidad: Number(data) } };
}

/** Descuenta del inventario todos los materiales del proyecto y lo deja finalizado. */
export async function finalizarProyecto(id: string): Promise<Resultado<ResumenFinalizar>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finalizar_proyecto", { p_id: id });
  if (error) return { ok: false, error: error.message };

  refrescar();
  const r = (data ?? {}) as Partial<ResumenFinalizar>;
  return {
    ok: true,
    data: {
      bajas: Number(r.bajas ?? 0),
      faltantes: (r.faltantes ?? []).map((f) => ({ ...f, faltan: Number(f.faltan) })),
      omitidos: r.omitidos ?? [],
    },
  };
}

/** Devuelve al inventario lo que se descontó al finalizar y deja el proyecto abierto. */
export async function reabrirProyecto(id: string): Promise<Resultado> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("reabrir_proyecto", { p_id: id });
  if (error) return { ok: false, error: error.message };

  refrescar();
  return { ok: true, data: undefined };
}
