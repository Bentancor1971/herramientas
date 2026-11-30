"use client";

import { useState } from "react";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { plural, type Ubicacion } from "@/lib/ubicaciones";

/**
 * Botón "QR" de una ubicación: muestra el código grande, el enlace, y ofrece descargar la etiqueta
 * PNG o abrir la hoja de etiquetas (esta + todo lo de adentro) para imprimir.
 */
export function BotonQR({
  ubicacion,
  url,
  svg,
  cantidadAdentro,
}: {
  ubicacion: Ubicacion;
  url: string;
  /** SVG del QR generado en el servidor (con la librería qrcode). */
  svg: string;
  /** Cantidad de ubicaciones que tiene adentro (a cualquier nivel). */
  cantidadAdentro: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const toast = useToast();
  const padres = ubicacion.ruta_nombres.slice(0, -1).join(" › ") || "Espacio principal";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Enlace copiado");
    } catch {
      toast("No pude copiar; seleccioná el enlace a mano");
    }
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => setAbierto(true)}>
        QR
      </button>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo={<span className="tape">{ubicacion.nombre}</span>}>
        <p className="m-0 text-mute">
          {padres} · {plural(ubicacion.items_total, "ítem", "ítems")}
        </p>
        <div
          className="w-[min(260px,70vw)] justify-self-center rounded-xl border border-line bg-white p-2 [&_svg]:block [&_svg]:size-full"
          role="img"
          aria-label={`Código QR de ${ubicacion.nombre}`}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="m-0 text-center text-[13px] [overflow-wrap:anywhere] text-mute">{url}</p>
        <p className="m-0">
          Pegalo en la caja o el estante. Al escanearlo con el celular se abre esta ubicación con todo lo que tiene.
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={copiar}>
            Copiar enlace
          </button>
          <a className="btn" href={`/api/etiqueta/${ubicacion.id}`} download>
            Descargar etiqueta
          </a>
          <a className="btn" href={`/api/hoja/${ubicacion.id}`} target="_blank" rel="noreferrer">
            {cantidadAdentro ? `Hoja: esta y ${cantidadAdentro} más` : "Hoja para imprimir"}
          </a>
          <span className="flex-1" />
          <button type="button" className="btn btn-pri" onClick={() => setAbierto(false)}>
            Listo
          </button>
        </div>
      </Modal>
    </>
  );
}
