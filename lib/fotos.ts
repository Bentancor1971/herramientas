import "server-only";
import { SUPABASE_URL } from "@/lib/env";
import { BUCKET_FOTOS, rutaMiniatura, type FotoUrls } from "@/lib/fotos-comun";
import { createClient } from "@/lib/supabase/server";

/** Duración de las signed URLs: 1 hora. */
const VENCE_EN = 60 * 60;

/**
 * Firma (en el servidor) la foto grande y la miniatura de cada path. Devuelve path → URLs.
 *
 * Las URLs quedan relativas (/storage/v1/object/sign/...) y next.config las reenvía a Supabase.
 * Así funcionan igual desde la PC y desde el celular en la red local (donde 127.0.0.1 no sirve).
 */
export async function firmarFotos(paths: (string | null | undefined)[]) {
  const unicos = [...new Set(paths.filter((p): p is string => !!p))];
  const res = new Map<string, FotoUrls>();
  if (!unicos.length) return res;

  const supabase = await createClient();
  const todos = unicos.flatMap((p) => [p, rutaMiniatura(p)]);
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrls(todos, VENCE_EN);
  if (error || !data) return res; // sin fotos no se rompe la página

  const url = new Map<string, string>();
  for (const d of data) if (d.path && d.signedUrl && !d.error) url.set(d.path, relativa(d.signedUrl));
  for (const p of unicos) {
    const grande = url.get(p);
    if (grande) res.set(p, { grande, thumb: url.get(rutaMiniatura(p)) ?? grande });
  }
  return res;
}

function relativa(signedUrl: string) {
  return signedUrl.startsWith(SUPABASE_URL) ? signedUrl.slice(SUPABASE_URL.length) : signedUrl;
}
