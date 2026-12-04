"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";

/**
 * Modo selección de una lista (ítems o ubicaciones): qué está marcado y si el modo está activo.
 * Solo una lista de la página selecciona a la vez: al empezar en una, las demás salen.
 */
export type Seleccion = {
  activa: boolean;
  ids: Set<string>;
  empezar: () => void;
  terminar: () => void;
  alternar: (id: string) => void;
  marcar: (ids: string[], si: boolean) => void;
};

const EVENTO = "taller:seleccion";

export function useSeleccion(): Seleccion {
  const yo = useId();
  const [activa, setActiva] = useState(false);
  const [ids, setIds] = useState<Set<string>>(() => new Set());

  const terminar = useCallback(() => {
    setActiva(false);
    setIds(new Set());
  }, []);

  const empezar = useCallback(() => {
    window.dispatchEvent(new CustomEvent(EVENTO, { detail: yo }));
    setActiva(true);
  }, [yo]);

  // Otra lista empezó a seleccionar: esta sale.
  useEffect(() => {
    const otra = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== yo) terminar();
    };
    window.addEventListener(EVENTO, otra);
    return () => window.removeEventListener(EVENTO, otra);
  }, [yo, terminar]);

  // Esc sale del modo (si hay un diálogo abierto, Esc es para cerrarlo a él).
  useEffect(() => {
    if (!activa) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) terminar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [activa, terminar]);

  const alternar = useCallback((id: string) => {
    setIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  const marcar = useCallback((lista: string[], si: boolean) => {
    setIds((prev) => {
      const n = new Set(prev);
      for (const id of lista) {
        if (si) n.add(id);
        else n.delete(id);
      }
      return n;
    });
  }, []);

  return useMemo(
    () => ({ activa, ids, empezar, terminar, alternar, marcar }),
    [activa, ids, empezar, terminar, alternar, marcar],
  );
}

/**
 * Título de una lista con su botón de selección a la derecha: "Seleccionar" para entrar al modo y,
 * ya adentro, "Todos" / "Ninguno" para los de esta lista.
 */
export function CabeceraSeleccion({ titulo, sel, ids }: { titulo?: React.ReactNode; sel: Seleccion; ids: string[] }) {
  const todos = ids.length > 0 && ids.every((id) => sel.ids.has(id));
  const boton = !ids.length ? null : !sel.activa ? (
    <button type="button" className="link text-sm" onClick={sel.empezar}>
      Seleccionar
    </button>
  ) : (
    <button type="button" className="link text-sm" onClick={() => sel.marcar(ids, !todos)}>
      {todos ? "Ninguno" : `Todos (${ids.length})`}
    </button>
  );

  if (!titulo) return boton ? <div className="-mt-2 mb-1 flex justify-end">{boton}</div> : null;
  return (
    <div className="mt-7 mb-2.5 flex flex-wrap items-center justify-between gap-x-3">
      <h3 className="m-0 flex items-baseline gap-2 text-[17px] font-bold">{titulo}</h3>
      {boton}
    </div>
  );
}

/** Círculo de selección (vacío o con tilde) que va encima de la foto o de la tarjeta. */
export function MarcaSeleccion({ marcado, className = "" }: { marcado: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none grid size-6 place-items-center rounded-full border-2 shadow-sm ${
        marcado ? "border-ink bg-ink text-bg" : "border-ink/60 bg-bg/90"
      } ${className}`}
    >
      {marcado ? (
        <svg viewBox="0 0 16 16" className="size-3.5">
          <path
            d="M3 8.5l3.2 3L13 4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </span>
  );
}

/** Barra fija abajo con la cantidad marcada y las acciones. Mientras está, la página deja lugar al final para no tapar nada. */
export function BarraSeleccion({
  texto,
  onListo,
  children,
}: {
  texto: string;
  onListo: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const antes = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "160px";
    return () => {
      document.body.style.paddingBottom = antes;
    };
  }, []);

  return (
    <>
      <div
        role="region"
        aria-label="Acciones sobre lo seleccionado"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line2 bg-bg shadow-[0_-8px_24px_rgba(0,0,0,.12)]"
      >
        <div className="wrap flex flex-wrap items-center gap-2 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <b aria-live="polite" className="mr-auto tabular-nums">
            {texto}
          </b>
          {children}
          <button type="button" className="btn btn-pri" onClick={onListo}>
            Listo
          </button>
        </div>
      </div>
    </>
  );
}

/** Botones de pie de los diálogos de acciones en bloque. */
export function PieAccion({
  onCancelar,
  pendiente,
  texto,
  peligro = false,
}: {
  onCancelar: () => void;
  pendiente: boolean;
  texto: string;
  peligro?: boolean;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
      <button type="button" className="btn" onClick={onCancelar}>
        Cancelar
      </button>
      <button className={peligro ? "btn btn-danger" : "btn btn-pri"} disabled={pendiente}>
        {pendiente ? "Guardando…" : texto}
      </button>
    </div>
  );
}

export function ErrorAccion({ mensaje }: { mensaje?: string }) {
  return mensaje ? (
    <p role="alert" className="m-0 font-semibold text-red">
      {mensaje}
    </p>
  ) : null;
}
