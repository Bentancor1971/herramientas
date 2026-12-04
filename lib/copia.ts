import { z } from "zod";
import { VALORES_MOTIVO } from "@/lib/bajas";
import { VALORES_CATEGORIA, VALORES_ESTADO } from "@/lib/items";

/**
 * Formato de la copia de seguridad (JSON) y su validación. Lo usan el navegador (al leer el archivo)
 * y el servidor (antes de llamar a la rpc `importar`).
 *
 * {
 *   "app": "taller", "version": 1, "exportado_en": "2026-11-30T…",
 *   "ubicaciones": [{ id, nombre, padre_id, creado_en, foto?: { jpg: "<base64>" } }],
 *   "items":       [{ id, nombre, tipo, cantidad, unidad, stock_minimo, ubicacion_id, prestado_a,
 *                     prestado_desde, categoria, estado,
 *                     notas, creado_en, dado_de_baja_en, foto?: { jpg: "<base64>" } }],
 *   "proyectos":           [{ id, nombre, notas, estado, finalizado_en, creado_en }],
 *   "proyecto_materiales": [{ proyecto_id, item_id, cantidad, creado_en }],
 *   "bajas":               [{ id, item_id, item_nombre, unidad, tipo, cantidad, motivo, nota,
 *                             proyecto_id, creado_en }]
 * }
 * Versión 1 no tenía proyectos ni bajas: se importa igual (quedan vacíos).
 */
export const VERSION_COPIA = 2;
export const MAX_UBICACIONES = 5000;
export const MAX_ITEMS = 20000;
export const MAX_PROYECTOS = 5000;
export const MAX_BAJAS = 100000;

const nulo = (v: unknown) => (v === "" || v === undefined ? null : v);
const textoNulo = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : nulo(v)), z.string().max(max).nullable());
const numeroNulo = z.preprocess(
  (v) => (v === null || v === undefined || v === "" ? null : Number(String(v).replace(",", "."))),
  z.number().min(0).nullable(),
);
const fecha = z.string().max(40).optional().catch(undefined);
const fechaNula = z.string().max(40).nullable().optional().default(null).catch(null);
const idNulo = z.preprocess(nulo, z.guid().nullable());
/** Solo se aceptan rutas de foto de la carpeta propia; las valida la rpc. */
const fotoPath = z.string().max(200).nullable().optional().catch(null);

export const FilaUbicacion = z.object({
  id: z.guid(),
  nombre: z.string().trim().min(1).max(120),
  padre_id: idNulo.optional().default(null),
  creado_en: fecha,
  foto_path: fotoPath,
});

export const FilaItem = z.object({
  id: z.guid(),
  nombre: z.string().trim().min(1).max(160),
  tipo: z.enum(["herramienta", "material"]).catch("herramienta"),
  cantidad: numeroNulo.transform((n) => n ?? 0).catch(0),
  unidad: textoNulo(30).optional().default(null),
  stock_minimo: numeroNulo.optional().default(null).catch(null),
  ubicacion_id: idNulo.optional().default(null),
  prestado_a: textoNulo(80).optional().default(null),
  prestado_desde: z.iso.date().nullable().optional().default(null).catch(null),
  categoria: z.enum(VALORES_CATEGORIA).nullable().optional().default(null).catch(null),
  estado: z.enum(VALORES_ESTADO).nullable().optional().default(null).catch(null),
  notas: textoNulo(2000).optional().default(null),
  creado_en: fecha,
  foto_path: fotoPath,
  dado_de_baja_en: fechaNula,
});

export const FilaProyecto = z.object({
  id: z.guid(),
  nombre: z.string().trim().min(1).max(120),
  notas: textoNulo(2000).optional().default(null),
  estado: z.enum(["abierto", "finalizado"]).catch("abierto"),
  finalizado_en: fechaNula,
  creado_en: fecha,
});

export const FilaProyectoMaterial = z.object({
  proyecto_id: z.guid(),
  item_id: z.guid(),
  cantidad: z.preprocess((v) => Number(String(v).replace(",", ".")), z.number().positive()),
  creado_en: fecha,
});

export const FilaBaja = z.object({
  id: z.guid(),
  item_id: idNulo.optional().default(null),
  item_nombre: z.string().trim().min(1).max(160).catch("(sin nombre)"),
  unidad: textoNulo(30).optional().default(null),
  tipo: z.enum(["parcial", "total"]).catch("parcial"),
  cantidad: numeroNulo.transform((n) => n ?? 0).catch(0),
  motivo: z.enum(VALORES_MOTIVO).catch("otro"),
  nota: textoNulo(500).optional().default(null).catch(null),
  proyecto_id: idNulo.optional().default(null).catch(null),
  creado_en: fecha,
});

export const DatosImportar = z.object({
  ubicaciones: z.array(FilaUbicacion).max(MAX_UBICACIONES, `Máximo ${MAX_UBICACIONES} ubicaciones`),
  items: z.array(FilaItem).max(MAX_ITEMS, `Máximo ${MAX_ITEMS} ítems`),
  proyectos: z.array(FilaProyecto).max(MAX_PROYECTOS, `Máximo ${MAX_PROYECTOS} proyectos`).optional().default([]),
  proyecto_materiales: z.array(FilaProyectoMaterial).max(MAX_ITEMS * 5).optional().default([]),
  bajas: z.array(FilaBaja).max(MAX_BAJAS, `Máximo ${MAX_BAJAS} bajas`).optional().default([]),
});
export type DatosImportar = z.infer<typeof DatosImportar>;

/** Foto que viene adentro del archivo, para subir después de importar los datos. */
export type FotoAdjunta = { tipo: "item" | "ubicacion"; id: string; mime: string; base64: string };

export type CopiaLeida = {
  datos: DatosImportar;
  fotos: FotoAdjunta[];
  origen: "taller" | "prototipo";
};

/** data:image/png;base64,AAAA → { mime, base64 } */
function desdeDataUrl(v: unknown) {
  if (typeof v !== "string") return null;
  const m = v.match(/^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
  return m ? { mime: m[1], base64: m[2] } : null;
}

/**
 * Lee el contenido de un archivo de copia. Acepta el formato de esta app y el del prototipo HTML
 * ({ locs, items } con ids cortos y fotos como data URL). Tira Error con un mensaje para mostrar.
 */
export function leerCopia(texto: string): CopiaLeida {
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error("Ese archivo no es un JSON válido");
  }
  if (!json || typeof json !== "object") throw new Error("Ese archivo no es una copia de este inventario");
  const o = json as Record<string, unknown>;

  if (Array.isArray(o.locs) && Array.isArray(o.items)) return desdePrototipo(o.locs, o.items);
  if (!Array.isArray(o.ubicaciones) || !Array.isArray(o.items)) {
    throw new Error("Ese archivo no es una copia de este inventario");
  }

  const fotos: FotoAdjunta[] = [];
  const conFoto = (tipo: FotoAdjunta["tipo"]) => (fila: unknown) => {
    const f = fila as { id?: unknown; foto?: { jpg?: unknown } };
    if (typeof f?.id === "string" && typeof f.foto?.jpg === "string" && /^[A-Za-z0-9+/=]+$/.test(f.foto.jpg)) {
      fotos.push({ tipo, id: f.id, mime: "image/jpeg", base64: f.foto.jpg });
    }
  };
  o.ubicaciones.forEach(conFoto("ubicacion"));
  o.items.forEach(conFoto("item"));

  // Las rutas de fotos del archivo son de otra sesión: no se usan (las fotos se vuelven a subir).
  const sinRutas = (filas: unknown[]) => filas.map((f) => ({ ...(f as object), foto_path: null }));
  const r = DatosImportar.safeParse({
    ubicaciones: sinRutas(o.ubicaciones),
    items: sinRutas(o.items),
    proyectos: o.proyectos,
    proyecto_materiales: o.proyecto_materiales,
    bajas: o.bajas,
  });
  if (!r.success) throw new Error(mensajeError(r.error));
  const ids = new Set([...r.data.ubicaciones.map((u) => u.id), ...r.data.items.map((i) => i.id)]);
  return { datos: r.data, fotos: fotos.filter((f) => ids.has(f.id)), origen: "taller" };
}

/**
 * uuid v4. crypto.randomUUID() solo existe en páginas seguras (https o localhost); desde el celular
 * por la red local (http://192.168.x.x) no está, pero getRandomValues sí.
 */
function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Convierte una copia del prototipo HTML: ids nuevos (uuid), nombres de campos en castellano. */
function desdePrototipo(locs: unknown[], items: unknown[]): CopiaLeida {
  const nuevoId = new Map<string, string>();
  const id = (viejo: unknown) => {
    if (typeof viejo !== "string" || !viejo) return null;
    if (!nuevoId.has(viejo)) nuevoId.set(viejo, uuid());
    return nuevoId.get(viejo)!;
  };
  const fotos: FotoAdjunta[] = [];

  const ubicaciones = locs.map((l) => {
    const x = l as Record<string, unknown>;
    const u = { id: id(x.id), nombre: x.name, padre_id: id(x.parent) };
    const f = desdeDataUrl(x.photo);
    if (f && u.id) fotos.push({ tipo: "ubicacion", id: u.id, ...f });
    return u;
  });
  const lista = items.map((i) => {
    const x = i as Record<string, unknown>;
    const it = {
      id: id(x.id),
      nombre: x.name,
      tipo: x.kind === "material" ? "material" : "herramienta",
      cantidad: x.qty,
      unidad: x.unit,
      stock_minimo: x.kind === "material" ? x.min : null,
      ubicacion_id: id(x.loc),
      prestado_a: x.lent,
      notas: x.notes,
    };
    const f = desdeDataUrl(x.photo);
    if (f && it.id) fotos.push({ tipo: "item", id: it.id, ...f });
    return it;
  });

  const r = DatosImportar.safeParse({ ubicaciones, items: lista });
  if (!r.success) throw new Error(mensajeError(r.error));
  return { datos: r.data, fotos, origen: "prototipo" };
}

function mensajeError(e: z.ZodError) {
  const i = e.issues[0];
  const donde = i.path.length ? ` (${i.path.join(" › ")})` : "";
  return `El archivo tiene un dato que no entiendo${donde}: ${i.message}`;
}

/** Fecha local para nombres de archivo: 2026-11-30 */
export const hoy = () => new Date().toLocaleDateString("sv-SE");
