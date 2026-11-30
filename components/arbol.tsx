"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useUbicaciones } from "@/components/ubicaciones-context";
import { hijas, type Ubicacion } from "@/lib/ubicaciones";

const CLAVE = "taller-arbol-abiertas";

/** Id de la ubicación que se está viendo (/ubicacion/[id]) o null. */
export function useUbicacionActual() {
  const pathname = usePathname();
  const m = pathname.match(/^\/ubicacion\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Árbol de ubicaciones colapsable con la cantidad de ítems de cada rama.
 * En escritorio va fijo a la izquierda; en el celular queda plegado arriba del contenido.
 */
export function Arbol({ totalItems }: { totalItems: number }) {
  const todas = useUbicaciones();
  const pathname = usePathname();
  const actual = useUbicacionActual();

  // Arranca con las raíces abiertas; después de montar se recupera lo que dejaste abierto.
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(hijas(todas, null).map((u) => u.id)));
  const [panel, setPanel] = useState(false);

  useEffect(() => {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
      if (Array.isArray(guardadas)) setAbiertas(new Set(guardadas));
    } catch {}
  }, []);

  // Abre el camino hasta la ubicación actual.
  useEffect(() => {
    const u = todas.find((x) => x.id === actual);
    if (!u) return;
    setAbiertas((prev) => {
      const faltan = u.ruta_ids.slice(0, -1).filter((id) => !prev.has(id));
      return faltan.length ? new Set([...prev, ...faltan]) : prev;
    });
  }, [actual, todas]);

  // En el celular, al navegar se pliega para dejar ver el contenido.
  useEffect(() => setPanel(false), [pathname]);

  function alternar(id: string) {
    setAbiertas((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      try {
        localStorage.setItem(CLAVE, JSON.stringify([...n]));
      } catch {}
      return n;
    });
  }

  const enInicio = pathname === "/";

  return (
    <div className="perforado rounded-[14px] border border-line p-3 md:sticky md:top-4 md:max-h-[calc(100dvh-32px)] md:overflow-auto">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between rounded-lg px-2 text-left font-bold md:hidden"
        aria-expanded={panel}
        aria-controls="arbol-ubicaciones"
        onClick={() => setPanel((p) => !p)}
      >
        Ubicaciones
        <span aria-hidden className="text-sm text-mute">
          {panel ? "▲" : "▼"}
        </span>
      </button>

      <nav id="arbol-ubicaciones" aria-label="Ubicaciones" className={`${panel ? "block" : "hidden"} md:block`}>
        <Link
          href="/"
          aria-current={enInicio ? "page" : undefined}
          className={`flex min-h-11 items-center justify-between rounded-lg px-2 font-bold no-underline ${
            enInicio ? "bg-y text-graphite" : "text-ink"
          }`}
        >
          <span>Todo</span>
          <span className="text-[13px] font-normal tabular-nums opacity-70">{totalItems}</span>
        </Link>
        <Rama todas={todas} padreId={null} nivel={0} abiertas={abiertas} actual={actual} alternar={alternar} />
      </nav>
    </div>
  );
}

function Rama({
  todas,
  padreId,
  nivel,
  abiertas,
  actual,
  alternar,
}: {
  todas: Ubicacion[];
  padreId: string | null;
  nivel: number;
  abiertas: Set<string>;
  actual: string | null;
  alternar: (id: string) => void;
}) {
  const lista = hijas(todas, padreId);
  if (!lista.length) return null;

  return (
    <ul className="m-0 list-none p-0">
      {lista.map((u) => {
        const tieneHijas = u.sububicaciones > 0;
        const abierta = abiertas.has(u.id);
        const sel = u.id === actual;
        return (
          <li key={u.id}>
            <div
              className={`grid grid-cols-[32px_minmax(0,1fr)_auto] items-center rounded-lg ${
                sel ? "bg-y font-bold text-graphite" : ""
              }`}
              style={{ paddingLeft: nivel * 14 }}
            >
              {tieneHijas ? (
                <button
                  type="button"
                  onClick={() => alternar(u.id)}
                  aria-expanded={abierta}
                  aria-label={`${abierta ? "Cerrar" : "Abrir"} ${u.nombre}`}
                  className={`h-11 w-8 text-[12px] ${sel ? "text-graphite" : "text-mute"}`}
                >
                  {abierta ? "▼" : "▶"}
                </button>
              ) : (
                <span />
              )}
              <Link
                href={`/ubicacion/${u.id}`}
                aria-current={sel ? "page" : undefined}
                className="flex min-h-11 items-center truncate px-1.5 text-[15px] text-inherit no-underline"
              >
                <span className="truncate">{u.nombre}</span>
              </Link>
              <span className={`pr-2 text-[13px] tabular-nums ${sel ? "text-graphite" : "text-mute"}`}>
                {u.items_total}
              </span>
            </div>
            {tieneHijas && abierta ? (
              <Rama
                todas={todas}
                padreId={u.id}
                nivel={nivel + 1}
                abiertas={abiertas}
                actual={actual}
                alternar={alternar}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
