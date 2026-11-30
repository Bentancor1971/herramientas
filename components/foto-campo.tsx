"use client";

import { useEffect, useState } from "react";
import type { CambioFoto } from "@/lib/fotos-cliente";

/**
 * Campo de foto: "Sacar foto" (abre la cámara en el celular), "Galería" y "Quitar".
 * No sube nada: avisa el cambio con onCambio y el formulario la sube al guardar.
 */
export function FotoCampo({
  urlActual,
  cambio,
  onCambio,
}: {
  urlActual?: string | null;
  cambio: CambioFoto;
  onCambio: (c: CambioFoto) => void;
}) {
  const [previa, setPrevia] = useState<string | null>(null);

  useEffect(() => {
    if (cambio.tipo !== "nueva") return setPrevia(null);
    const url = URL.createObjectURL(cambio.archivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [cambio]);

  const mostrada = cambio.tipo === "nueva" ? previa : cambio.tipo === "quitar" ? null : urlActual;

  function elegir(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir la misma
    if (archivo) onCambio({ tipo: "nueva", archivo });
  }

  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-semibold">Foto</span>
      <div className="flex flex-wrap items-center gap-2.5">
        {mostrada ? (
          <img src={mostrada} alt="Foto elegida" className="size-[72px] rounded-[10px] object-cover" />
        ) : (
          <span className="grid size-[72px] place-items-center rounded-[10px] border border-dashed border-line2 text-center text-xs text-mute">
            Sin foto
          </span>
        )}
        {/* En el celular abre la cámara trasera; en la compu es igual que "Galería". */}
        <label className="btn hidden pointer-coarse:inline-flex">
          Sacar foto
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={elegir} />
        </label>
        <label className="btn">
          {mostrada ? "Cambiar" : "Galería"}
          <input type="file" accept="image/*" className="sr-only" onChange={elegir} />
        </label>
        {mostrada ? (
          <button
            type="button"
            className="btn"
            onClick={() => onCambio(urlActual ? { tipo: "quitar" } : { tipo: "igual" })}
          >
            Quitar
          </button>
        ) : cambio.tipo === "quitar" ? (
          <button type="button" className="link text-sm" onClick={() => onCambio({ tipo: "igual" })}>
            Dejar la que estaba
          </button>
        ) : null}
      </div>
    </div>
  );
}
