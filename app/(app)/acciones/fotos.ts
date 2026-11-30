"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BUCKET_FOTOS, rutaMiniatura } from "@/lib/fotos-comun";
import { Id } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import type { Resultado } from "./resultado";

const Tipo = z.enum(["item", "ubicacion"]);

/** Saca la foto de un ítem o una ubicación y borra los archivos. */
export async function quitarFoto(tipo: "item" | "ubicacion", id: string): Promise<Resultado> {
  if (!Tipo.safeParse(tipo).success || !Id.safeParse(id).success) return { ok: false, error: "Datos inválidos" };

  const supabase = await createClient();
  const tabla = tipo === "item" ? "items" : "ubicaciones";
  const { data: fila } = await supabase.from(tabla).select("foto_path").eq("id", id).maybeSingle();
  if (!fila) return { ok: false, error: "Ya no existe" };

  const { error } = await supabase.from(tabla).update({ foto_path: null }).eq("id", id);
  if (error) return { ok: false, error: `No pude quitar la foto: ${error.message}` };

  if (fila.foto_path) {
    await supabase.storage.from(BUCKET_FOTOS).remove([fila.foto_path, rutaMiniatura(fila.foto_path)]);
  }
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/**
 * Limpieza general: borra de la carpeta del usuario toda foto que ninguna fila use.
 * Se usa después de reemplazar todo (importar / deshacer una importación).
 */
export async function purgarHuerfanas(): Promise<number> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;

  const storage = supabase.storage.from(BUCKET_FOTOS);
  const archivos: string[] = [];
  for (const carpeta of ["item", "ubicacion"]) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await storage.list(`${user.id}/${carpeta}`, { limit: 1000, offset });
      if (error) return 0; // ante la duda, no se borra nada
      archivos.push(...data.map((f) => `${user.id}/${carpeta}/${f.name}`));
      if (data.length < 1000) break;
    }
  }
  const grandes = archivos.filter((a) => a.endsWith(".jpg") && !a.endsWith("_thumb.jpg"));
  const antes = archivos.length;
  await purgarFotos(grandes);
  // Miniaturas sueltas (sin su foto grande) también sobran.
  const huerfanas = archivos.filter((a) => a.endsWith("_thumb.jpg") && !grandes.includes(a.replace(/_thumb\.jpg$/, ".jpg")));
  if (huerfanas.length) await storage.remove(huerfanas);
  return antes;
}

/**
 * Borra archivos de fotos que ya nadie usa. Se llama cuando vence el "Deshacer" de un borrado
 * (mientras se puede deshacer, la foto tiene que seguir existiendo).
 */
export async function purgarFotos(paths: string[]): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const formato = new RegExp(`^${user.id}/(item|ubicacion)/[0-9a-f-]{36}\\.jpg$`);
  const candidatos = [...new Set(paths)].filter((p) => typeof p === "string" && formato.test(p));

  if (!candidatos.length) return;

  // Si se deshizo o algo la volvió a usar, no se toca. (Una consulta por tabla, no una por foto.)
  const [items, ubicaciones] = await Promise.all([
    supabase.from("items").select("foto_path").not("foto_path", "is", null),
    supabase.from("ubicaciones").select("foto_path").not("foto_path", "is", null),
  ]);
  if (items.error || ubicaciones.error) return; // ante la duda, no se borra nada
  const enUso = new Set([...items.data, ...ubicaciones.data].map((f) => f.foto_path));

  const sobran = candidatos.filter((p) => !enUso.has(p)).flatMap((p) => [p, rutaMiniatura(p)]);
  for (let i = 0; i < sobran.length; i += 100) {
    await supabase.storage.from(BUCKET_FOTOS).remove(sobran.slice(i, i + 100));
  }
}
