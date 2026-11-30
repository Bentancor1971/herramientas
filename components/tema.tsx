"use client";

import { useEffect, useState } from "react";

export const CLAVE_TEMA = "taller-tema";
type Tema = "sistema" | "light" | "dark";

/**
 * Script que corre antes de pintar (en el <head>) para aplicar el tema guardado sin parpadeo.
 * Va como string porque se inyecta tal cual.
 */
export const scriptTema = `try{var t=localStorage.getItem("${CLAVE_TEMA}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** Selector de tema: como el sistema, claro u oscuro. */
export function SelectorTema() {
  const [tema, setTema] = useState<Tema>("sistema");

  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setTema(t === "light" || t === "dark" ? t : "sistema");
  }, []);

  function elegir(t: Tema) {
    setTema(t);
    try {
      if (t === "sistema") {
        delete document.documentElement.dataset.theme;
        localStorage.removeItem(CLAVE_TEMA);
      } else {
        document.documentElement.dataset.theme = t;
        localStorage.setItem(CLAVE_TEMA, t);
      }
    } catch {}
  }

  const opciones: [Tema, string][] = [
    ["sistema", "Auto"],
    ["light", "Claro"],
    ["dark", "Oscuro"],
  ];

  return (
    <fieldset className="m-0 border-0 px-3 py-2">
      <legend className="mb-1.5 px-0 text-sm text-mute">Tema</legend>
      <div className="flex gap-1.5">
        {opciones.map(([valor, texto]) => (
          <label key={valor} className="flex-1">
            <input
              type="radio"
              name="tema"
              value={valor}
              checked={tema === valor}
              onChange={() => elegir(valor)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-line2 px-2 text-sm font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {texto}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
