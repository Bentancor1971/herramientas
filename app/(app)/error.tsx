"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Si algo falla al cargar una página (sin conexión, Supabase caído…), se muestra esto en vez de romper todo. */
export default function ErrorPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid justify-items-start gap-3">
      <h2 className="h-page m-0">
        <span className="tape">Algo falló</span>
      </h2>
      <p className="m-0 max-w-prose text-mute">
        No pude cargar esta página. Puede ser la conexión o que el servidor no esté respondiendo.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-pri" onClick={reset}>
          Reintentar
        </button>
        <Link href="/" className="btn">
          Ir a todo el espacio
        </Link>
      </div>
    </div>
  );
}
