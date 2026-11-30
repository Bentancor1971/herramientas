import type { Database } from "@/lib/database.types";

type FilaVista = Database["public"]["Views"]["ubicaciones_con_ruta"]["Row"];

/** Ubicación con su ruta completa y conteos (fila de la vista ubicaciones_con_ruta). */
export type Ubicacion = {
  id: string;
  nombre: string;
  padre_id: string | null;
  foto_path: string | null;
  ruta: string;
  ruta_ids: string[];
  ruta_nombres: string[];
  profundidad: number;
  sububicaciones: number;
  items_directos: number;
  items_total: number;
};

/** Columnas que se piden a la vista. */
export const COLUMNAS_UBICACION =
  "id, nombre, padre_id, foto_path, ruta, ruta_ids, ruta_nombres, profundidad, sububicaciones, items_directos, items_total";

/** Las vistas de Postgres salen con todo nullable en los tipos generados; acá se fija la forma real. */
export function aUbicacion(f: Partial<FilaVista>): Ubicacion {
  return {
    id: f.id!,
    nombre: f.nombre ?? "",
    padre_id: f.padre_id ?? null,
    foto_path: f.foto_path ?? null,
    ruta: f.ruta ?? f.nombre ?? "",
    ruta_ids: f.ruta_ids ?? [f.id!],
    ruta_nombres: f.ruta_nombres ?? [f.nombre ?? ""],
    profundidad: f.profundidad ?? 0,
    sububicaciones: f.sububicaciones ?? 0,
    items_directos: f.items_directos ?? 0,
    items_total: f.items_total ?? 0,
  };
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });
export const porNombre = <T extends { nombre: string }>(a: T, b: T) => collator.compare(a.nombre, b.nombre);
export const porRuta = (a: Ubicacion, b: Ubicacion) => collator.compare(a.ruta, b.ruta);

/** Hijas directas de una ubicación (o raíces si padreId es null), ordenadas por nombre. */
export function hijas(todas: Ubicacion[], padreId: string | null) {
  return todas.filter((u) => u.padre_id === padreId).sort(porNombre);
}

/** Ids de la ubicación y de todo lo que tiene adentro (para excluirlos al elegir un nuevo padre). */
export function ellaYDescendientes(todas: Ubicacion[], id: string) {
  return new Set(todas.filter((u) => u.ruta_ids.includes(id)).map((u) => u.id));
}

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
