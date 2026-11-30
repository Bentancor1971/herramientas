import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { BUCKET_FOTOS, rutaFoto, rutaMiniatura } from "@/lib/fotos-comun";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Límite de lo que llega (el navegador ya la achica antes de mandarla). */
const MAX_BYTES = 15 * 1024 * 1024;

const Campos = z.object({
  tipo: z.enum(["item", "ubicacion"]),
  id: z.guid(),
});

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

/**
 * Sube la foto de un ítem o una ubicación.
 * La achica con sharp a máx. 1200 px (JPEG 80) + miniatura de 300 px, y guarda en
 * fotos/{uid}/{tipo}/{id}.jpg y {id}_thumb.jpg. Usa la sesión del usuario: RLS y las
 * políticas de Storage deciden qué puede tocar.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return error("Tenés que iniciar sesión", 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return error("No llegó ninguna foto", 400);
  }

  const campos = Campos.safeParse({ tipo: form.get("tipo"), id: form.get("id") });
  if (!campos.success) return error("Datos inválidos", 400);
  const { tipo, id } = campos.data;

  const archivo = form.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return error("No llegó ninguna foto", 400);
  if (archivo.size > MAX_BYTES) return error("La foto es muy pesada (máx. 15 MB)", 413);

  // ¿Existe y es tuyo? (RLS: si no es tuyo, no aparece)
  const tabla = tipo === "item" ? "items" : "ubicaciones";
  const { data: fila } = await supabase.from(tabla).select("id").eq("id", id).maybeSingle();
  if (!fila) return error(tipo === "item" ? "Ese ítem no existe" : "Esa ubicación no existe", 404);

  let grande: Buffer;
  let miniatura: Buffer;
  try {
    const original = sharp(Buffer.from(await archivo.arrayBuffer()), { failOn: "none" }).rotate(); // respeta EXIF
    [grande, miniatura] = await Promise.all([
      original
        .clone()
        .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer(),
      original
        .clone()
        .resize({ width: 300, height: 300, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 75, mozjpeg: true })
        .toBuffer(),
    ]);
  } catch {
    return error("No pude leer esa imagen. Probá con una foto JPG o PNG.", 415);
  }

  const path = rutaFoto(user.id, tipo, id);
  const storage = supabase.storage.from(BUCKET_FOTOS);
  const opciones = { contentType: "image/jpeg", upsert: true, cacheControl: "3600" };
  const [r1, r2] = await Promise.all([
    storage.upload(path, grande, opciones),
    storage.upload(rutaMiniatura(path), miniatura, opciones),
  ]);
  const errSubida = r1.error ?? r2.error;
  if (errSubida) return error(`No pude guardar la foto: ${errSubida.message}`, 500);

  const { error: errFila } = await supabase.from(tabla).update({ foto_path: path }).eq("id", id);
  if (errFila) return error(`No pude guardar la foto: ${errFila.message}`, 500);

  revalidatePath("/", "layout");
  return NextResponse.json({ foto_path: path });
}
