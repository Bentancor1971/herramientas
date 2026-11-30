"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { importarDatos } from "@/app/(app)/acciones/datos";
import { purgarHuerfanas } from "@/app/(app)/acciones/fotos";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { hoy, leerCopia, type CopiaLeida, type DatosImportar } from "@/lib/copia";
import { subirFoto } from "@/lib/fotos-cliente";
import { plural } from "@/lib/ubicaciones";

const VACIO: DatosImportar = { ubicaciones: [], items: [], proyectos: [], proyecto_materiales: [], bajas: [] };

/** Hace `fn` sobre cada elemento, de a `n` a la vez, avisando el avance. */
async function deANoMas<T>(lista: T[], n: number, fn: (x: T) => Promise<void>, avance: (hechos: number) => void) {
  let i = 0;
  let hechos = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, lista.length) }, async () => {
      while (i < lista.length) {
        const x = lista[i++];
        await fn(x);
        avance(++hechos);
      }
    }),
  );
}

function blobABase64(b: Blob) {
  return new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

function base64AFile(base64: string, mime: string) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], "foto", { type: mime });
}

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function DatosPanel({ actuales }: { actuales: { ubicaciones: number; items: number } }) {
  const router = useRouter();
  const toast = useToast();
  const archivo = useRef<HTMLInputElement>(null);

  const [conFotos, setConFotos] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [copia, setCopia] = useState<CopiaLeida | null>(null);
  const [vaciar, setVaciar] = useState(false);
  const [error, setError] = useState<string>();

  /** JSON completo: datos del servidor + fotos que baja el navegador (base64 adentro del archivo). */
  async function exportarJson() {
    setError(undefined);
    setOcupado("Preparando la copia…");
    try {
      const res = await fetch(`/api/exportar?formato=json${conFotos ? "&urls=1" : ""}`);
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "No pude armar la copia");
      const json = await res.json();
      if (conFotos) {
        type Fila = { foto_url?: string; foto?: { jpg: string } };
        const filas: Fila[] = [...json.ubicaciones, ...json.items];
        const conFoto = filas.filter((f) => f.foto_url);
        let fallas = 0;
        await deANoMas(
          conFoto,
          4,
          async (f) => {
            try {
              const r = await fetch(f.foto_url!);
              if (!r.ok) throw new Error();
              f.foto = { jpg: await blobABase64(await r.blob()) };
            } catch {
              fallas++;
            }
          },
          (n) => setOcupado(`Bajando fotos ${n} de ${conFoto.length}…`),
        );
        filas.forEach((f) => delete f.foto_url);
        if (fallas) toast(`Ojo: ${plural(fallas, "foto no se pudo", "fotos no se pudieron")} bajar`);
      }
      descargar(new Blob([JSON.stringify(json)], { type: "application/json" }), `taller-copia-${hoy()}.json`);
      toast("Copia de seguridad descargada");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pude armar la copia");
    } finally {
      setOcupado(null);
    }
  }

  async function elegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setError(undefined);
    try {
      setCopia(leerCopia(await f.text()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pude leer ese archivo");
    }
  }

  /** Reemplaza todo por `datos`, sube sus fotos y ofrece deshacer. */
  async function reemplazar(datos: DatosImportar, fotos: CopiaLeida["fotos"], mensaje: string) {
    setCopia(null);
    setVaciar(false);
    setError(undefined);
    setOcupado("Reemplazando…");
    try {
      const r = await importarDatos(datos);
      if (!r.ok) return setError(r.error);
      const { previo } = r.data;

      let fallas = 0;
      if (fotos.length) {
        await deANoMas(
          fotos,
          3,
          async (f) => {
            try {
              await subirFoto(f.tipo, f.id, base64AFile(f.base64, f.mime));
            } catch {
              fallas++;
            }
          },
          (n) => setOcupado(`Subiendo fotos ${n} de ${fotos.length}…`),
        );
      }
      router.refresh();
      toast(fallas ? `${mensaje} (${plural(fallas, "foto no subió", "fotos no subieron")})` : mensaje, {
        deshacer: async () => {
          const rr = await importarDatos(previo);
          if (!rr.ok) return toast(rr.error);
          void purgarHuerfanas();
          router.refresh();
          toast("Listo, quedó como antes");
        },
        // Las fotos de lo que había se borran recién cuando ya no se puede deshacer.
        alVencer: () => void purgarHuerfanas(),
      });
    } finally {
      setOcupado(null);
    }
  }

  const fotosEnCopia = copia?.fotos.length ?? 0;

  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <h3 className="m-0 text-[17px] font-bold">Exportar</h3>
        <p className="m-0 max-w-prose text-mute">
          La <b className="text-ink">copia de seguridad (JSON)</b> tiene todo: ubicaciones, ítems y, si querés, las fotos.
          Sirve para restaurar o para pasar los datos a otra instalación. El <b className="text-ink">CSV</b> es para
          abrir el inventario en Excel o Google Sheets.
        </p>
        <label className="flex min-h-11 items-center gap-2.5 font-semibold">
          <input
            type="checkbox"
            checked={conFotos}
            onChange={(e) => setConFotos(e.target.checked)}
            className="size-5 min-h-0 accent-[var(--ink)]"
          />
          Incluir las fotos (el archivo queda más pesado)
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-pri" onClick={exportarJson} disabled={!!ocupado}>
            Descargar copia (JSON)
          </button>
          <a className="btn" href="/api/exportar?formato=csv" download>
            Descargar inventario (CSV)
          </a>
        </div>
      </section>

      <section id="restaurar" className="grid gap-3">
        <h3 className="m-0 text-[17px] font-bold">Restaurar una copia</h3>
        <p className="m-0 max-w-prose text-mute">
          Elegí un archivo JSON de esta app (o una copia del prototipo HTML). Antes de cambiar nada te muestro qué
          tiene y te pido confirmación. <b className="text-ink">Reemplaza todo lo que tenés ahora</b> (se puede
          deshacer durante unos segundos).
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => archivo.current?.click()} disabled={!!ocupado}>
            Elegir archivo…
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setVaciar(true)} disabled={!!ocupado}>
            Empezar vacío
          </button>
        </div>
        <input
          ref={archivo}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={elegirArchivo}
        />
      </section>

      <div aria-live="polite">
        {ocupado ? <p className="m-0 font-semibold">{ocupado}</p> : null}
        {error ? (
          <p role="alert" className="m-0 font-semibold text-red">
            {error}
          </p>
        ) : null}
      </div>

      <Modal abierto={!!copia} onCerrar={() => setCopia(null)} titulo="¿Restaurar esta copia?">
        {copia ? (
          <>
            <p className="m-0">
              {copia.origen === "prototipo" ? "Es una copia del prototipo HTML. " : ""}
              Tiene <b>{plural(copia.datos.ubicaciones.length, "ubicación", "ubicaciones")}</b> y{" "}
              <b>{plural(copia.datos.items.length, "ítem", "ítems")}</b>
              {copia.datos.proyectos.length ? <>, {plural(copia.datos.proyectos.length, "proyecto", "proyectos")}</> : null}
              {copia.datos.bajas.length ? <>, {plural(copia.datos.bajas.length, "baja", "bajas")} en el historial</> : null}
              {fotosEnCopia ? <>, con {plural(fotosEnCopia, "foto", "fotos")}</> : ", sin fotos"}.
            </p>
            <p className="m-0">
              Reemplaza lo que tenés ahora ({plural(actuales.ubicaciones, "ubicación", "ubicaciones")} y{" "}
              {plural(actuales.items, "ítem", "ítems")}).
            </p>
            <div className="mt-1.5 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" onClick={() => setCopia(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  reemplazar(
                    copia.datos,
                    copia.fotos,
                    `Copia restaurada: ${plural(copia.datos.items.length, "ítem", "ítems")}`,
                  )
                }
              >
                Reemplazar todo
              </button>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal abierto={vaciar} onCerrar={() => setVaciar(false)} titulo="¿Empezar vacío?">
        <p className="m-0">
          Se borran todas las ubicaciones ({actuales.ubicaciones}), todos los ítems ({actuales.items}), los
          proyectos y el historial de bajas. Podés
          deshacerlo enseguida después. Si querés guardarlos, descargá antes una copia.
        </p>
        <div className="mt-1.5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={() => setVaciar(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-danger" onClick={() => reemplazar(VACIO, [], "Inventario vacío")}>
            Borrar todo
          </button>
        </div>
      </Modal>
    </div>
  );
}
