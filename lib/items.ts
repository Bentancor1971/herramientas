import type { Database } from "@/lib/database.types";
import type { FotoUrls } from "@/lib/fotos-comun";

export type Item = Database["public"]["Tables"]["items"]["Row"];

/** Ítem listo para mostrar: con las URLs firmadas de su foto (si tiene). */
export type ItemVista = Item & { foto: FotoUrls | null };

/** 1234.5 → "1.234,5" (hasta 2 decimales). */
export function formatoCantidad(n: number | null | undefined) {
  const x = Number(n);
  return Number.isFinite(x) ? x.toLocaleString("es-UY", { maximumFractionDigits: 2 }) : "0";
}

/** Material con mínimo cargado que llegó a ese número (misma regla que la columna para_reponer). */
export function estaParaReponer(it: Pick<Item, "tipo" | "stock_minimo">, cantidad: number) {
  return it.tipo === "material" && it.stock_minimo != null && cantidad <= it.stock_minimo;
}

/** Categoría del ítem (opcional). */
export const CATEGORIAS = [
  ["nuevo", "Nuevo"],
  ["usado", "Usado"],
] as const;

/** Estado del ítem (opcional). */
export const ESTADOS = [
  ["bien", "Bien"],
  ["medio", "Medio"],
  ["mal", "Mal"],
] as const;

export const VALORES_CATEGORIA = CATEGORIAS.map(([v]) => v) as ["nuevo", "usado"];
export const VALORES_ESTADO = ESTADOS.map(([v]) => v) as ["bien", "medio", "mal"];

/** "usado" → "Usado"; null o desconocido → null. */
export const textoCategoria = (v: string | null | undefined) => CATEGORIAS.find(([k]) => k === v)?.[1] ?? null;
export const textoEstado = (v: string | null | undefined) => ESTADOS.find(([k]) => k === v)?.[1] ?? null;

/** Hoy en Uruguay, como "AAAA-MM-DD" (lo que espera un <input type="date">). */
export function hoyUY() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(new Date());
}

/** "2026-12-03" → "3 dic." (con el año si no es el actual). */
export function formatoFecha(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  const conAnio = iso.slice(0, 4) !== hoyUY().slice(0, 4);
  return d.toLocaleDateString("es-UY", {
    day: "numeric",
    month: "short",
    ...(conAnio ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}
