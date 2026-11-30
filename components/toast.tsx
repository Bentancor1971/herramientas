"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Opciones = {
  /** Si está, el aviso muestra "Deshacer" durante 7 segundos. */
  deshacer?: () => void | Promise<void>;
  /** Se llama si el aviso se va sin que hayas tocado "Deshacer" (venció o lo reemplazó otro). */
  alVencer?: () => void;
};
type Toast = Opciones & { id: number; mensaje: string };
type Mostrar = (mensaje: string, opciones?: Opciones) => void;

const ToastContext = createContext<Mostrar>(() => {});

const DURACION_DESHACER = 7000;
const DURACION_AVISO = 3000;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const actual = useRef<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Saca el aviso actual; si no se deshizo, avisa que venció. */
  const despedir = useCallback((deshecho: boolean) => {
    const t = actual.current;
    actual.current = null;
    setToast(null);
    if (t && !deshecho) t.alVencer?.();
  }, []);

  const mostrar = useCallback<Mostrar>(
    (mensaje, opciones) => {
      clearTimeout(timer.current);
      if (actual.current) despedir(false);
      const nuevo: Toast = { id: Date.now(), mensaje, ...opciones };
      actual.current = nuevo;
      setToast(nuevo);
      timer.current = setTimeout(() => {
        if (actual.current?.id === nuevo.id) despedir(false);
      }, nuevo.deshacer ? DURACION_DESHACER : DURACION_AVISO);
    },
    [despedir],
  );

  // Si cerrás la pestaña con un "Deshacer" pendiente, se da por vencido.
  useEffect(() => {
    const alSalir = () => actual.current?.alVencer?.();
    window.addEventListener("pagehide", alSalir);
    return () => {
      window.removeEventListener("pagehide", alSalir);
      clearTimeout(timer.current);
    };
  }, []);

  async function deshacer() {
    const t = actual.current;
    if (!t?.deshacer) return;
    clearTimeout(timer.current);
    setOcupado(true);
    actual.current = null; // ya no vence: se deshizo
    setToast(null);
    try {
      await t.deshacer();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      <div
        aria-live="polite"
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
      >
        {toast ? (
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-xl bg-tape py-2.5 pr-3 pl-4 text-tapeink shadow-[0_10px_30px_rgba(0,0,0,.25)] motion-safe:animate-[subir_.22s_ease-out]"
          >
            <span>{toast.mensaje}</span>
            {toast.deshacer ? (
              <button
                type="button"
                onClick={deshacer}
                disabled={ocupado}
                className="min-h-11 rounded-lg bg-y px-3 font-bold text-graphite"
              >
                Deshacer
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
