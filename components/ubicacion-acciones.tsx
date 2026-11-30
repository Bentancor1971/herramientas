"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  borrarUbicacion,
  crearUbicacion,
  editarUbicacion,
  restaurarUbicacion,
} from "@/app/(app)/acciones/ubicaciones";
import { purgarFotos } from "@/app/(app)/acciones/fotos";
import { useUbicacionActual } from "@/components/arbol";
import { FotoCampo } from "@/components/foto-campo";
import { Modal } from "@/components/modal";
import { SelectUbicacion } from "@/components/select-ubicacion";
import { useToast } from "@/components/toast";
import { useUbicaciones } from "@/components/ubicaciones-context";
import { aplicarCambioFoto, type CambioFoto } from "@/lib/fotos-cliente";
import { ellaYDescendientes, plural, type Ubicacion } from "@/lib/ubicaciones";

/**
 * Botón "+ Ubicación" / "+ Adentro". Si no se pasa `padreId`, propone como padre la ubicación
 * que se está viendo (igual que en el prototipo).
 */
export function BotonNuevaUbicacion({
  padreId,
  children,
  className = "btn",
}: {
  padreId?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const actual = useUbicacionActual();
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const [foto, setFoto] = useState<CambioFoto>({ tipo: "igual" });

  function cerrar() {
    setAbierto(false);
    setError(undefined);
    setFoto({ tipo: "igual" });
  }

  function enviar(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const r = await crearUbicacion(formData);
      if (!r.ok) return setError(r.error);
      const errFoto = foto.tipo === "nueva" ? await aplicarCambioFoto("ubicacion", r.data.id, foto) : null;
      cerrar();
      const nombre = String(formData.get("nombre")).trim();
      toast(errFoto ? `Se creó ${nombre}, pero la foto no: ${errFoto}` : `Ubicación creada: ${nombre}`);
      router.push(`/ubicacion/${r.data.id}`);
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>
        {children}
      </button>
      <Modal abierto={abierto} onCerrar={cerrar} titulo="Nueva ubicación">
        <form onSubmit={alEnviar(enviar)} className="grid gap-3.5">
          <Campos padreDefault={padreId === undefined ? actual : padreId} />
          <FotoCampo cambio={foto} onCambio={setFoto} />
          <Error mensaje={error} />
          <Pie onCancelar={cerrar} pendiente={pendiente} />
        </form>
      </Modal>
    </>
  );
}

/** Botón "Editar" de una ubicación: cambiar nombre, moverla o eliminarla (con deshacer). */
export function BotonEditarUbicacion({ ubicacion, fotoUrl }: { ubicacion: Ubicacion; fotoUrl?: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const [foto, setFoto] = useState<CambioFoto>({ tipo: "igual" });
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const todas = useUbicaciones();

  const excluir = ellaYDescendientes(todas, ubicacion.id);
  const padre = todas.find((u) => u.id === ubicacion.padre_id);

  function cerrar() {
    setAbierto(false);
    setConfirmando(false);
    setError(undefined);
    setFoto({ tipo: "igual" });
  }

  function guardar(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const r = await editarUbicacion(ubicacion.id, formData);
      if (!r.ok) return setError(r.error);
      const errFoto = foto.tipo === "igual" ? null : await aplicarCambioFoto("ubicacion", ubicacion.id, foto);
      cerrar();
      router.refresh();
      toast(errFoto ? `Se guardó, pero la foto no: ${errFoto}` : "Cambios guardados");
    });
  }

  function eliminar() {
    setError(undefined);
    startTransition(async () => {
      const r = await borrarUbicacion(ubicacion.id);
      if (!r.ok) return setError(r.error);
      cerrar();
      const { snapshot, padreId } = r.data;
      router.push(padreId ? `/ubicacion/${padreId}` : "/");
      router.refresh();
      toast(`Ubicación eliminada: ${ubicacion.nombre}`, {
        deshacer: async () => {
          const rr = await restaurarUbicacion(snapshot);
          if (!rr.ok) return toast(rr.error);
          router.refresh();
          toast("Listo, quedó como antes");
        },
        alVencer: () => {
          if (ubicacion.foto_path) void purgarFotos([ubicacion.foto_path]);
        },
      });
    });
  }

  const adentro = [
    ubicacion.items_directos ? plural(ubicacion.items_directos, "ítem", "ítems") : null,
    ubicacion.sububicaciones ? plural(ubicacion.sububicaciones, "lugar", "lugares") : null,
  ].filter(Boolean);

  return (
    <>
      <button type="button" className="btn" onClick={() => setAbierto(true)}>
        Editar
      </button>
      <Modal
        abierto={abierto}
        onCerrar={cerrar}
        titulo={confirmando ? "¿Eliminar esta ubicación?" : "Editar ubicación"}
      >
        {confirmando ? (
          <div className="grid gap-3.5">
            <p className="m-0">
              <b>{ubicacion.nombre}</b> se borra.{" "}
              {adentro.length ? (
                <>
                  Lo que tiene adentro ({adentro.join(", ")}) pasa a <b>{padre?.nombre ?? "Sin ubicación"}</b>.
                </>
              ) : (
                "Está vacía."
              )}
            </p>
            <Error mensaje={error} />
            <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
              <button type="button" className="btn" onClick={() => setConfirmando(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-danger" onClick={eliminar} disabled={pendiente}>
                {pendiente ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={alEnviar(guardar)} className="grid gap-3.5">
            <Campos nombre={ubicacion.nombre} padreDefault={ubicacion.padre_id} excluir={excluir} />
            <FotoCampo urlActual={fotoUrl} cambio={foto} onCambio={setFoto} />
            <Error mensaje={error} />
            <Pie
              onCancelar={cerrar}
              pendiente={pendiente}
              izquierda={
                <button type="button" className="btn btn-danger" onClick={() => setConfirmando(true)}>
                  Eliminar
                </button>
              }
            />
          </form>
        )}
      </Modal>
    </>
  );
}

/** onSubmit que no deja que el navegador recargue y pasa los datos del formulario. */
function alEnviar(fn: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    fn(new FormData(e.currentTarget));
  };
}

function Campos({
  nombre = "",
  padreDefault,
  excluir,
}: {
  nombre?: string;
  padreDefault: string | null;
  excluir?: Set<string>;
}) {
  return (
    <>
      <label className="grid gap-1.5 text-sm font-semibold">
        Nombre
        <input
          name="nombre"
          required
          maxLength={120}
          defaultValue={nombre}
          autoComplete="off"
          placeholder="Ej.: Caja roja de tornillos"
          autoFocus
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">
        Está dentro de
        <SelectUbicacion
          name="padre_id"
          defaultValue={padreDefault}
          excluir={excluir}
          textoVacio="Nada (es un espacio principal)"
        />
      </label>
    </>
  );
}

function Error({ mensaje }: { mensaje?: string }) {
  return mensaje ? (
    <p role="alert" className="m-0 font-semibold text-red">
      {mensaje}
    </p>
  ) : null;
}

function Pie({
  onCancelar,
  pendiente,
  izquierda,
}: {
  onCancelar: () => void;
  pendiente: boolean;
  izquierda?: React.ReactNode;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      {izquierda}
      <span className="flex-1" />
      <button type="button" className="btn" onClick={onCancelar}>
        Cancelar
      </button>
      <button className="btn btn-pri" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar"}
      </button>
    </div>
  );
}
