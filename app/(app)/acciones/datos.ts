"use server";

import { revalidatePath } from "next/cache";
import { DatosImportar } from "@/lib/copia";
import type { Json } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

/**
 * Reemplaza TODO el inventario por `datos` (en una transacción, con la rpc `importar`).
 * Devuelve lo que había antes, para "Deshacer". Las fotos se suben aparte, después.
 */
export async function importarDatos(datos: unknown): Promise<Resultado<{ previo: DatosImportar }>> {
  const parsed = DatosImportar.safeParse(datos);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, error: `Datos inválidos (${i.path.join(" › ")}): ${i.message}` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("importar", { p_datos: parsed.data as unknown as Json });
  if (error) return { ok: false, error: `No se importó nada: ${error.message}` };

  revalidatePath("/", "layout");
  // Lo previo viene de la base (con las rutas de fotos propias): sirve tal cual para deshacer.
  const previo = DatosImportar.safeParse(data);
  return { ok: true, data: { previo: previo.success
        ? previo.data
        : { ubicaciones: [], items: [], proyectos: [], proyecto_materiales: [], bajas: [] } } };
}
