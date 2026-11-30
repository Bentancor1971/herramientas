"use server";

import { revalidatePath } from "next/cache";
import { bajaDesdeForm, Id } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

const refrescar = () => revalidatePath("/", "layout");

/**
 * Da de baja un ítem: total (sale del inventario, queda guardado) o parcial (descuenta una cantidad).
 * Devuelve el id de la baja, para poder deshacerla con anularBaja.
 */
export async function darDeBaja(itemId: string, formData: FormData): Promise<Resultado<{ id: string }>> {
  if (!Id.safeParse(itemId).success) return { ok: false, error: "Id inválido" };
  const parsed = bajaDesdeForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { cantidad, motivo, nota } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dar_de_baja", {
    p_item: itemId,
    p_motivo: motivo,
    ...(cantidad != null ? { p_cantidad: cantidad } : {}),
    ...(nota ? { p_nota: nota } : {}),
  });
  if (error) return { ok: false, error: error.message };

  refrescar();
  return { ok: true, data: { id: data } };
}

/** Anula una baja: devuelve la cantidad (parcial) o reactiva el ítem (total). Sale del historial. */
export async function anularBaja(id: string): Promise<Resultado> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Id inválido" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("anular_baja", { p_id: id });
  if (error) return { ok: false, error: error.message };

  refrescar();
  return { ok: true, data: undefined };
}
