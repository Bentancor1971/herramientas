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
