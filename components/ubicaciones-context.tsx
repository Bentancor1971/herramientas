"use client";

import { createContext, useContext } from "react";
import type { Ubicacion } from "@/lib/ubicaciones";

const UbicacionesContext = createContext<Ubicacion[]>([]);

/** Todas las ubicaciones (las lee el layout una vez). Las usan el árbol y los selects de "dónde va". */
export function UbicacionesProvider({ value, children }: { value: Ubicacion[]; children: React.ReactNode }) {
  return <UbicacionesContext.Provider value={value}>{children}</UbicacionesContext.Provider>;
}

export const useUbicaciones = () => useContext(UbicacionesContext);
