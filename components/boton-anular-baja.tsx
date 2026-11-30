"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { anularBaja } from "@/app/(app)/acciones/bajas";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { formatoCantidad } from "@/lib/items";

/**
 * "Reactivar" (baja total: el ítem vuelve al inventario) o "Anular" (baja parcial: se devuelve la cantidad).
 * Pide confirmación porque la baja sale del historial.
 */
export function BotonAnularBaja({
  baja,
}: {
  baja: { id: string; tipo: string; item_nombre: string; cantidad: number; unidad: string | null };
}) {
  const router = useRouter();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const total = baja.tipo === "total";
  const cant = `${formatoCantidad(baja.cantidad)} ${baja.unidad ?? ""}`.trim();

  function confirmar() {
    setError(undefined);
    startTransition(async () => {
      const r = await anularBaja(baja.id);
      if (!r.ok) return setError(r.error);
      setAbierto(false);
      router.refresh();
      toast(total ? `Reactivado: ${baja.item_nombre}` : `Se devolvieron ${cant} a ${baja.item_nombre}`);
    });
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => setAbierto(true)}>
        {total ? "Reactivar" : "Anular"}
      </button>
      <Modal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo={total ? `¿Reactivar ${baja.item_nombre}?` : "¿Anular esta baja?"}
      >
        <p className="m-0">
          {total ? (
            <>Vuelve al inventario, en su ubicación y con la cantidad que tenía ({cant}).</>
          ) : (
            <>
              Se devuelven <b>{cant}</b> a <b>{baja.item_nombre}</b>.
            </>
          )}{" "}
          La baja sale del historial.
        </p>
        {error ? (
          <p role="alert" className="m-0 font-semibold text-red">
            {error}
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={() => setAbierto(false)}>
            Cancelar
          </button>
          <button type="button" className="btn btn-pri" onClick={confirmar} disabled={pendiente}>
            {pendiente ? "Guardando…" : total ? "Reactivar" : "Anular baja"}
          </button>
        </div>
      </Modal>
    </>
  );
}
