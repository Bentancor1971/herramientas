"use client";

import { quitarFoto } from "@/app/(app)/acciones/fotos";
import type { TipoFoto } from "@/lib/fotos-comun";

/** Qué hacer con la foto al guardar el formulario. */
export type CambioFoto = { tipo: "igual" } | { tipo: "nueva"; archivo: File } | { tipo: "quitar" };

/**
 * Achica la foto en el navegador antes de subirla (máx. 2000 px, JPEG 90): las fotos del celular
 * pesan 5–12 MB y así la subida es rápida y entra en el límite de Vercel (4,5 MB).
 * El servidor después la deja en 1200 px + miniatura. Si el navegador no puede leerla, va la original.
 */
async function achicar(archivo: File, max = 2000): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * escala));
    canvas.height = Math.max(1, Math.round(bmp.height * escala));
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    return blob ?? archivo;
  } catch {
    return archivo;
  }
}

export async function subirFoto(tipo: TipoFoto, id: string, archivo: File) {
  const fd = new FormData();
  fd.set("tipo", tipo);
  fd.set("id", id);
  fd.set("archivo", await achicar(archivo), "foto.jpg");
  const res = await fetch("/api/fotos", { method: "POST", body: fd });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({ error: "No pude subir la foto" }));
    throw new Error(error);
  }
}

/** Aplica el cambio de foto después de guardar el ítem/ubicación. Devuelve un error o null. */
export async function aplicarCambioFoto(tipo: TipoFoto, id: string, cambio: CambioFoto): Promise<string | null> {
  try {
    if (cambio.tipo === "nueva") await subirFoto(tipo, id, cambio.archivo);
    if (cambio.tipo === "quitar") {
      const r = await quitarFoto(tipo, id);
      if (!r.ok) return r.error;
    }
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "No pude guardar la foto";
  }
}
