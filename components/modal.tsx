"use client";

import { useEffect, useRef } from "react";

/**
 * Diálogo modal nativo (<dialog>): atrapa el foco, cierra con Esc y devuelve el foco al botón que lo abrió.
 * Se monta solo mientras `abierto` es true.
 */
export function Modal({
  abierto,
  onCerrar,
  titulo,
  children,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  if (!abierto) return null;

  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      onClick={(e) => {
        // Click en el fondo oscuro (fuera de la caja) cierra.
        if (e.target === ref.current) onCerrar();
      }}
      aria-labelledby="modal-titulo"
      className="m-auto w-[min(560px,calc(100%-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain rounded-2xl bg-bg p-0 text-ink backdrop:bg-[rgba(8,10,12,.55)]"
    >
      <div className="grid gap-3.5 p-[22px]">
        <h2 id="modal-titulo" className="h-page m-0 text-[28px]">
          {titulo}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
