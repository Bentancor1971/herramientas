"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cerrarSesion } from "@/app/login/actions";
import { SelectorTema } from "@/components/tema";

/** Menú "Más ▾" de la franja: etiquetas, copias y datos, tema y cerrar sesión. Cierra al tocar afuera, con Esc o al navegar. */
export function MenuMas({ email }: { email?: string | null }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const cerrar = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("click", cerrar, true);
    document.addEventListener("keydown", cerrar);
    return () => {
      document.removeEventListener("click", cerrar, true);
      document.removeEventListener("keydown", cerrar);
    };
  }, []);

  const item = "flex min-h-11 items-center rounded-lg px-3 text-[15px] text-ink no-underline hover:bg-surf";
  const cerrar = () => ref.current && (ref.current.open = false);

  return (
    <details ref={ref} className="relative">
      <summary className="btn list-none [&::-webkit-details-marker]:hidden" aria-label="Más opciones">
        Más ▾
      </summary>
      <div className="absolute right-0 z-20 mt-1.5 grid min-w-64 rounded-xl border border-line bg-bg p-1.5 text-ink shadow-[0_12px_32px_rgba(0,0,0,.18)]">
        <a className={item} href="/api/hoja/todas" target="_blank" rel="noreferrer" onClick={cerrar}>
          Etiquetas QR de todas las ubicaciones
        </a>
        <Link className={item} href="/proyectos">
          Proyectos (descontar materiales)
        </Link>
        <Link className={item} href="/bajas">
          Historial de bajas
        </Link>
        <hr className="my-1.5 border-line" />
        <Link className={item} href="/datos">
          Copia de seguridad y restaurar…
        </Link>
        <a className={item} href="/api/exportar?formato=csv" download onClick={cerrar}>
          Descargar inventario (CSV)
        </a>
        <hr className="my-1.5 border-line" />
        <SelectorTema />
        <hr className="my-1.5 border-line" />
        <form action={cerrarSesion}>
          <button type="submit" className={`${item} w-full text-left`}>
            <span>
              Cerrar sesión
              {email ? <span className="block text-xs text-mute">{email}</span> : null}
            </span>
          </button>
        </form>
      </div>
    </details>
  );
}
