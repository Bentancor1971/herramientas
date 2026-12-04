"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deshacerMoverUbicaciones, moverUbicaciones } from "@/app/(app)/acciones/bloque";
import { Modal } from "@/components/modal";
import {
  BarraSeleccion,
  CabeceraSeleccion,
  ErrorAccion,
  MarcaSeleccion,
  PieAccion,
  type Seleccion,
  useSeleccion,
} from "@/components/seleccion";
import { useToast } from "@/components/toast";
import { useUbicaciones } from "@/components/ubicaciones-context";
import { plural, type Ubicacion } from "@/lib/ubicaciones";

const claseTarjeta =
  "grid min-h-[84px] content-start justify-items-start gap-2 rounded-xl border-[1.5px] bg-surf p-3.5 text-left text-sm text-ink no-underline";

function Contenido({ u }: { u: Ubicacion }) {
  return (
    <>
      <span className="tape tape-sm">{u.nombre}</span>
      <span className="text-mute">
        {plural(u.items_total, "ítem", "ítems")}
        {u.sububicaciones ? ` · ${plural(u.sububicaciones, "lugar adentro", "lugares adentro")}` : ""}
      </span>
    </>
  );
}

/** Tarjeta de una ubicación: su nombre como cinta y cuántas cosas tiene adentro. En modo selección, se marca. */
export function TarjetaUbicacion({ ubicacion: u, sel }: { ubicacion: Ubicacion; sel?: Seleccion }) {
  if (sel?.activa) {
    const marcado = sel.ids.has(u.id);
    return (
      <button
        type="button"
        onClick={() => sel.alternar(u.id)}
        aria-pressed={marcado}
        aria-label={`Seleccionar ${u.nombre}`}
        className={`${claseTarjeta} relative pr-10 ${marcado ? "border-ink" : "border-line"}`}
      >
        <MarcaSeleccion marcado={marcado} className="absolute top-3 right-3" />
        <Contenido u={u} />
      </button>
    );
  }
  return (
    <Link href={`/ubicacion/${u.id}`} className={`${claseTarjeta} border-line hover:border-ink`}>
      <Contenido u={u} />
    </Link>
  );
}

/** Grilla de ubicaciones con su título y "Seleccionar" para moverlas varias de una vez. */
export function GrillaUbicaciones({ ubicaciones, titulo }: { ubicaciones: Ubicacion[]; titulo?: React.ReactNode }) {
  const sel = useSeleccion();
  return (
    <>
      <CabeceraSeleccion titulo={titulo} sel={sel} ids={ubicaciones.map((u) => u.id)} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
        {ubicaciones.map((u) => (
          <TarjetaUbicacion key={u.id} ubicacion={u} sel={sel} />
        ))}
      </div>
      {sel.activa ? <BarraUbicaciones sel={sel} /> : null}
    </>
  );
}

const lugares = (n: number) => plural(n, "lugar", "lugares");

function BarraUbicaciones({ sel }: { sel: Seleccion }) {
  const router = useRouter();
  const toast = useToast();
  const todas = useUbicaciones();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const n = sel.ids.size;

  // No se puede meter un lugar adentro de sí mismo ni de algo que está adentro de él.
  const excluir = new Set(todas.filter((u) => u.ruta_ids.some((id) => sel.ids.has(id))).map((u) => u.id));

  function cerrar() {
    setAbierto(false);
    setError(undefined);
  }

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("destino") ?? "");
    const destino = v === "raiz" ? null : v;
    const nombre = destino ? (todas.find((u) => u.id === destino)?.nombre ?? "otra ubicación") : null;
    const ids = [...sel.ids];
    setError(undefined);
    startTransition(async () => {
      const r = await moverUbicaciones(ids, destino);
      if (!r.ok) return setError(r.error);
      cerrar();
      sel.terminar();
      router.refresh();
      const { antes, cantidad } = r.data;
      toast(
        nombre
          ? `Movidos adentro de ${nombre}: ${lugares(cantidad)}`
          : `Ahora son espacios principales: ${lugares(cantidad)}`,
        {
          deshacer: async () => {
            const rr = await deshacerMoverUbicaciones(antes);
            if (!rr.ok) return toast(rr.error);
            router.refresh();
            toast("Listo, quedó como antes");
          },
        },
      );
    });
  }

  return (
    <>
      <BarraSeleccion
        texto={n ? `${lugares(n)} seleccionado${n === 1 ? "" : "s"}` : "Tocá los lugares"}
        onListo={sel.terminar}
      >
        <button type="button" className="btn" disabled={!n} onClick={() => setAbierto(true)}>
          Mover adentro de…
        </button>
      </BarraSeleccion>

      <Modal abierto={abierto} onCerrar={cerrar} titulo={`Mover ${lugares(n)}`}>
        <form onSubmit={guardar} className="grid gap-3.5">
          <label className="grid gap-1.5 text-sm font-semibold">
            Van adentro de
            <select name="destino" required defaultValue="" autoFocus>
              <option value="" disabled>
                Elegí una ubicación…
              </option>
              <option value="raiz">Nada (pasan a ser espacios principales)</option>
              {todas
                .filter((u) => !excluir.has(u.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.ruta}
                  </option>
                ))}
            </select>
          </label>
          <p className="m-0 text-sm text-mute">Se mueven con todo lo que tienen adentro.</p>
          <ErrorAccion mensaje={error} />
          <PieAccion onCancelar={cerrar} pendiente={pendiente} texto="Mover" />
        </form>
      </Modal>
    </>
  );
}
