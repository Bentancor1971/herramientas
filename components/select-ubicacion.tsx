"use client";

import { useUbicaciones } from "@/components/ubicaciones-context";

/**
 * Select de ubicaciones que muestra la ruta completa ("Taller › Estantería metálica › Estante 1").
 * `excluir` saca opciones (por ejemplo, una ubicación y sus descendientes al moverla).
 */
export function SelectUbicacion({
  name,
  defaultValue,
  textoVacio = "Sin ubicación",
  excluir,
}: {
  name: string;
  defaultValue: string | null;
  textoVacio?: string;
  excluir?: Set<string>;
}) {
  const todas = useUbicaciones(); // ya vienen ordenadas por ruta
  return (
    <select name={name} defaultValue={defaultValue ?? ""}>
      <option value="">{textoVacio}</option>
      {todas
        .filter((u) => !excluir?.has(u.id))
        .map((u) => (
          <option key={u.id} value={u.id}>
            {u.ruta}
          </option>
        ))}
    </select>
  );
}
