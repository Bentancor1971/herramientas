"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const ESPERA_MS = 250;

/**
 * Buscador grande de la franja. Busca mientras escribís (a los 250 ms de dejar de tipear)
 * mostrando los resultados en /buscar?q=… Esc borra y vuelve a donde estabas.
 * Sin JavaScript funciona igual como formulario GET.
 */
export function Buscador() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const enBuscar = pathname === "/buscar";
  const qUrl = enBuscar ? (params.get("q") ?? "") : "";

  const [texto, setTexto] = useState(qUrl);
  const [buscando, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const volverA = useRef("/");

  // Si cambia la URL (por ejemplo, navegaste a otra página), el cuadro la acompaña.
  // (Si la URL es lo mismo que estás escribiendo, no se toca: no se come el espacio final.)
  useEffect(() => {
    setTexto((t) => (t.trim() === qUrl ? t : qUrl));
  }, [qUrl]);

  // Recuerda dónde estabas antes de buscar, para volver con Esc.
  useEffect(() => {
    if (!enBuscar) volverA.current = pathname;
  }, [enBuscar, pathname]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function ir(valor: string) {
    clearTimeout(timer.current);
    const q = valor.trim();
    startTransition(() => {
      if (!q) {
        if (enBuscar) router.replace(volverA.current);
        return;
      }
      const url = `/buscar?q=${encodeURIComponent(q)}`;
      // La primera búsqueda deja historial (el botón Atrás vuelve a donde estabas); el resto la reemplaza.
      if (enBuscar) router.replace(url);
      else router.push(url);
    });
  }

  function alEscribir(valor: string) {
    setTexto(valor);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => ir(valor), ESPERA_MS);
  }

  return (
    <form
      role="search"
      action="/buscar"
      onSubmit={(e) => {
        e.preventDefault();
        ir(texto);
      }}
      className="relative"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#16181b"
        strokeWidth="2.4"
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2"
      >
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </svg>
      <input
        type="search"
        name="q"
        value={texto}
        onChange={(e) => alEscribir(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setTexto("");
            ir("");
          }
        }}
        placeholder="Buscar: taladro, tarugos, caja eléctrica…"
        aria-label="Buscar herramientas, materiales o ubicaciones"
        autoComplete="off"
        enterKeyHint="search"
        className="h-14 w-full rounded-xl border-2 border-graphite bg-white pr-4 pl-12 text-[17px] font-medium text-graphite placeholder:text-[#6b6d70]"
      />
      {buscando ? (
        <span aria-hidden className="absolute top-1/2 right-11 -translate-y-1/2 text-sm text-[#6b6d70]">
          Buscando…
        </span>
      ) : null}
    </form>
  );
}
