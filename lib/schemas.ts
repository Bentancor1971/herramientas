import { z } from "zod";
import { VALORES_MOTIVO } from "@/lib/bajas";
import { VALORES_CATEGORIA, VALORES_ESTADO } from "@/lib/items";

export const Id = z.guid("Id inválido");

/** "" / null / undefined → null; el resto, texto sin espacios de más. */
const textoOpcional = (max: number, msg: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null),
    z.string().max(max, msg).nullable(),
  );

/** "" / null / undefined → null; si viene algo, tiene que ser uno de los valores. */
const opcionOpcional = <T extends [string, ...string[]]>(valores: T, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.enum(valores, { error: msg }).nullable());

/** "AAAA-MM-DD" (de un <input type="date">). "" → null. */
export const FechaOpcional = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.iso.date({ error: "La fecha no es válida" }).nullable(),
);

/** Acepta "0,5" y "0.5". "" → null. */
const numeroOpcional = z.preprocess((v) => {
  if (v == null) return null;
  const s = String(v).trim().replace(",", ".");
  return s === "" ? null : Number(s);
}, z.number({ error: "Tiene que ser un número" }).min(0, "No puede ser negativo").max(1e9).nullable());

export const ItemSchema = z
  .object({
    nombre: z.string().trim().min(1, "Poné un nombre").max(160, "El nombre es muy largo (máx. 160)"),
    tipo: z.enum(["herramienta", "material"], { error: "Elegí herramienta o material" }),
    cantidad: numeroOpcional.transform((n) => n ?? 0),
    unidad: textoOpcional(30, "La unidad es muy larga"),
    stock_minimo: numeroOpcional,
    ubicacion_id: z.preprocess((v) => (v === "" || v == null ? null : v), Id.nullable()),
    prestado_a: textoOpcional(80, "El nombre de a quién se lo prestaste es muy largo"),
    prestado_desde: FechaOpcional,
    categoria: opcionOpcional(VALORES_CATEGORIA, "Elegí nuevo o usado"),
    estado: opcionOpcional(VALORES_ESTADO, "Elegí bien, medio o mal"),
    notas: textoOpcional(2000, "Las notas son muy largas (máx. 2000)"),
  })
  // El mínimo solo tiene sentido en materiales.
  .transform((it) => ({
    ...it,
    stock_minimo: it.tipo === "material" ? it.stock_minimo : null,
    // Sin persona no hay fecha (si se presta sin fecha, la base pone la de hoy).
    prestado_desde: it.prestado_a ? it.prestado_desde : null,
  }));

export type ItemDatos = z.infer<typeof ItemSchema>;

/**
 * Baja de un ítem. alcance "total": sale del inventario (cantidad null).
 * alcance "parcial": se descuenta `cantidad`.
 */
export const BajaSchema = z
  .object({
    alcance: z.enum(["parcial", "total"], { error: "Elegí si es una cantidad o todo" }),
    cantidad: numeroOpcional,
    motivo: z.enum(VALORES_MOTIVO, { error: "Elegí un motivo" }),
    nota: textoOpcional(500, "La nota es muy larga (máx. 500)"),
  })
  .superRefine((b, ctx) => {
    if (b.alcance === "parcial" && !(b.cantidad && b.cantidad > 0)) {
      ctx.addIssue({ code: "custom", message: "Poné cuánto das de baja", path: ["cantidad"] });
    }
  })
  .transform((b) => ({
    cantidad: b.alcance === "total" ? null : b.cantidad,
    motivo: b.motivo,
    nota: b.nota,
  }));

export function bajaDesdeForm(formData: FormData) {
  return BajaSchema.safeParse({
    alcance: formData.get("alcance"),
    cantidad: formData.get("cantidad"),
    motivo: formData.get("motivo"),
    nota: formData.get("nota"),
  });
}

export const ProyectoSchema = z.object({
  nombre: z.string().trim().min(1, "Poné un nombre").max(120, "El nombre es muy largo (máx. 120)"),
  notas: textoOpcional(2000, "Las notas son muy largas (máx. 2000)"),
});

export function proyectoDesdeForm(formData: FormData) {
  return ProyectoSchema.safeParse({ nombre: formData.get("nombre"), notas: formData.get("notas") });
}

/** Cantidad asignada a un proyecto: "0,5" o "0.5"; 0 quita el material. */
export const CantidadAsignada = z.preprocess(
  (v) => (typeof v === "string" ? Number(v.trim().replace(",", ".")) : v),
  z.number({ error: "Tiene que ser un número" }).min(0, "No puede ser negativo").max(1e9),
);

export function itemDesdeForm(formData: FormData) {
  return ItemSchema.safeParse({
    nombre: formData.get("nombre"),
    tipo: formData.get("tipo"),
    cantidad: formData.get("cantidad"),
    unidad: formData.get("unidad"),
    stock_minimo: formData.get("stock_minimo"),
    ubicacion_id: formData.get("ubicacion_id"),
    prestado_a: formData.get("prestado_a"),
    prestado_desde: formData.get("prestado_desde"),
    categoria: formData.get("categoria"),
    estado: formData.get("estado"),
    notas: formData.get("notas"),
  });
}
