"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { anularBaja, darDeBaja } from "@/app/(app)/acciones/bajas";
import { useToast } from "@/components/toast";
import { MOTIVOS, textoMotivo } from "@/lib/bajas";
import { formatoCantidad, type ItemVista } from "@/lib/items";

/** Clases de las "pastillas" de opción (radio oculto + texto), igual que el tipo en la ficha del ítem. */
export const PASTILLA =
  "inline-flex min-h-11 items-center rounded-full border-[1.5px] border-line2 px-3.5 font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-45";

/**
 * Formulario de baja de un ítem:
 * - "Una cantidad": descuenta esa cantidad (sigue en el inventario).
 * - "Todo": sale del inventario, queda en el historial y se puede reactivar.
 */
export function FormularioBaja({ item, onCerrar }: { item: ItemVista; onCerrar: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const hay = Number(item.cantidad);
  const unidad = item.unidad ?? "";
  const puedeParcial = hay > 0;
  const [alcance, setAlcance] = useState<"parcial" | "total">(
    item.tipo === "material" && puedeParcial ? "parcial" : "total",
  );
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cant = String(fd.get("cantidad") ?? "").trim();
    const motivo = textoMotivo(String(fd.get("motivo") ?? "")).toLowerCase();
    setError(undefined);
    startTransition(async () => {
      const r = await darDeBaja(item.id, fd);
      if (!r.ok) return setError(r.error);
      onCerrar();
      router.refresh();
      const mensaje =
        alcance === "total"
          ? `Dado de baja: ${item.nombre} (${motivo})`
          : `Baja: ${cant} ${unidad} de ${item.nombre} (${motivo})`.replace(/\s+/g, " ");
      toast(mensaje, {
        deshacer: async () => {
          const rr = await anularBaja(r.data.id);
          if (!rr.ok) return toast(rr.error);
          router.refresh();
          toast("Listo, quedó como antes");
        },
      });
    });
  }

  return (
    <form onSubmit={enviar} className="grid gap-3.5">
      <p className="m-0 text-mute">
        <b className="text-ink">{item.nombre}</b> · hay {formatoCantidad(hay)} {unidad}
        {item.prestado_a ? <> · prestado a {item.prestado_a}</> : null}
      </p>

      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold">¿Qué das de baja?</legend>
        {(
          [
            ["parcial", "Una cantidad"],
            ["total", "Todo (sale del inventario)"],
          ] as const
        ).map(([valor, texto]) => (
          <label key={valor} className="block">
            <input
              type="radio"
              name="alcance"
              value={valor}
              checked={alcance === valor}
              disabled={valor === "parcial" && !puedeParcial}
              onChange={() => setAlcance(valor)}
              className="peer sr-only"
            />
            <span className={PASTILLA}>{texto}</span>
          </label>
        ))}
      </fieldset>

      {alcance === "parcial" ? (
        <label className="grid gap-1.5 text-sm font-semibold">
          Cantidad a descontar {unidad ? `(${unidad})` : ""}
          <input name="cantidad" inputMode="decimal" required autoFocus autoComplete="off" placeholder={`Hasta ${formatoCantidad(hay)}`} />
        </label>
      ) : (
        <p className="m-0 rounded-[10px] bg-surf p-3 text-sm">
          Deja de aparecer en su ubicación, en las búsquedas y en las listas. Queda en el{" "}
          <b>historial de bajas</b> y desde ahí lo podés reactivar.
        </p>
      )}

      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold">Motivo</legend>
        {MOTIVOS.map((m) => (
          <label key={m.valor} className="block">
            {/* Sin `required`: el aviso del navegador sobre un radio oculto queda mal ubicado; lo valida el servidor. */}
            <input type="radio" name="motivo" value={m.valor} className="peer sr-only" />
            <span className={PASTILLA}>{m.texto}</span>
          </label>
        ))}
      </fieldset>

      <label className="grid gap-1.5 text-sm font-semibold">
        Nota
        <input name="nota" maxLength={500} autoComplete="off" placeholder="Opcional: qué pasó, para qué se usó…" />
      </label>

      {error ? (
        <p role="alert" className="m-0 font-semibold text-red">
          {error}
        </p>
      ) : null}

      <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
        <button type="button" className="btn" onClick={onCerrar}>
          Cancelar
        </button>
        <button className="btn btn-danger" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Dar de baja"}
        </button>
      </div>
    </form>
  );
}
