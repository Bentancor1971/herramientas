import type { Database } from "@/lib/database.types";
import type { ItemVista } from "@/lib/items";

/** Motivos de baja (mismos valores que el check de la tabla `bajas`). */
export const MOTIVOS = [
  { valor: "consumido", texto: "Consumido / usado" },
  { valor: "roto", texto: "Roto" },
  { valor: "perdido", texto: "Perdido" },
  { valor: "vencido", texto: "Vencido" },
  { valor: "regalado", texto: "Regalado / vendido" },
  { valor: "otro", texto: "Otro" },
] as const;

export type Motivo = (typeof MOTIVOS)[number]["valor"];
export const VALORES_MOTIVO = ["consumido", "roto", "perdido", "vencido", "regalado", "otro"] as const satisfies readonly Motivo[];

export const textoMotivo = (m: string) => MOTIVOS.find((x) => x.valor === m)?.texto ?? m;
export const esMotivo = (m: unknown): m is Motivo => typeof m === "string" && MOTIVOS.some((x) => x.valor === m);

export type Baja = Database["public"]["Tables"]["bajas"]["Row"];
/** Baja con el nombre de su proyecto (si salió de uno). */
export type BajaVista = Baja & { proyecto_nombre: string | null };

export type Proyecto = Database["public"]["Tables"]["proyectos"]["Row"];

/** Un material asignado a un proyecto, con el ítem (y su foto) y cuánto se descontó si ya se finalizó. */
export type MaterialAsignado = {
  item: ItemVista;
  asignado: number;
  descontado: number;
};

/** Resultado de la rpc finalizar_proyecto. */
export type ResumenFinalizar = {
  bajas: number;
  faltantes: { nombre: string; unidad: string | null; faltan: number }[];
  omitidos: string[];
};

/** Fecha corta en hora de Uruguay: "30/11/2026 14:05". */
export function formatoFecha(iso: string, conHora = true) {
  return new Date(iso).toLocaleString("es-UY", {
    timeZone: "America/Montevideo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
