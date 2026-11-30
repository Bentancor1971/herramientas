/** Cosas de fotos que usan tanto el servidor como el navegador. */

export const BUCKET_FOTOS = "fotos";
export type TipoFoto = "item" | "ubicacion";

/** fotos/{uid}/{tipo}/{id}.jpg */
export const rutaFoto = (uid: string, tipo: TipoFoto, id: string) => `${uid}/${tipo}/${id}.jpg`;

/** {uid}/item/{id}.jpg → {uid}/item/{id}_thumb.jpg */
export const rutaMiniatura = (path: string) => path.replace(/\.jpg$/, "_thumb.jpg");

/** URLs firmadas de una foto: miniatura (300 px) y grande (1200 px). */
export type FotoUrls = { thumb: string; grande: string };
