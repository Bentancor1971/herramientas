"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import {
  borrarProyecto,
  crearProyecto,
  editarProyecto,
  finalizarProyecto,
  fijarMaterial,
  reabrirProyecto,
} from "@/app/(app)/acciones/proyectos";
import { IconoMaterial } from "@/components/iconos";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { useUbicaciones } from "@/components/ubicaciones-context";
import type { MaterialAsignado, Proyecto } from "@/lib/bajas";
import { formatoCantidad } from "@/lib/items";
import { plural } from "@/lib/ubicaciones";

/** Material que se puede elegir para un proyecto. */
export type MaterialDisponible = {
  id: string;
  nombre: string;
  unidad: string | null;
  cantidad: number;
  ubicacion_id: string | null;
};

const cant = (n: number, unidad: string | null) => `${formatoCantidad(n)} ${unidad ?? ""}`.trim();

/** Sin tildes y en minúsculas, para filtrar. */
const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// ---------------------------------------------------------------------------
// Crear / editar
// ---------------------------------------------------------------------------

function CamposProyecto({ proyecto }: { proyecto?: Proyecto }) {
  return (
    <>
      <label className="grid gap-1.5 text-sm font-semibold">
        Nombre
        <input
          name="nombre"
          required
          maxLength={120}
          defaultValue={proyecto?.nombre ?? ""}
          autoComplete="off"
          placeholder="Ej.: Estantería del garaje"
          autoFocus
        />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">
        Notas
        <textarea
          name="notas"
          rows={2}
          maxLength={2000}
          defaultValue={proyecto?.notas ?? ""}
          placeholder="Para quién es, medidas, fecha de entrega…"
        />
      </label>
    </>
  );
}

export function BotonNuevoProyecto({ className = "btn btn-pri" }: { className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(undefined);
    startTransition(async () => {
      const r = await crearProyecto(fd);
      if (!r.ok) return setError(r.error);
      setAbierto(false);
      toast(`Proyecto creado: ${String(fd.get("nombre")).trim()}`);
      router.push(`/proyectos/${r.data.id}`);
    });
  }

  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>
        + Proyecto
      </button>
      <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Nuevo proyecto">
        <form onSubmit={enviar} className="grid gap-3.5">
          <CamposProyecto />
          {error ? (
            <p role="alert" className="m-0 font-semibold text-red">
              {error}
            </p>
          ) : null}
          <div className="mt-1.5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
            <button className="btn btn-pri" disabled={pendiente}>
              {pendiente ? "Guardando…" : "Crear"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

// ---------------------------------------------------------------------------
// Acciones del proyecto: editar, eliminar, finalizar, reabrir
// ---------------------------------------------------------------------------

export function AccionesProyecto({ proyecto, materiales }: { proyecto: Proyecto; materiales: MaterialAsignado[] }) {
  const router = useRouter();
  const toast = useToast();
  const [modal, setModal] = useState<"editar" | "borrar" | "finalizar" | "reabrir" | null>(null);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const abierto = proyecto.estado === "abierto";

  const cerrar = () => {
    setModal(null);
    setError(undefined);
  };

  function hacer(fn: () => Promise<string | void>) {
    setError(undefined);
    startTransition(async () => {
      const err = await fn();
      if (err) setError(err);
    });
  }

  const editar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    hacer(async () => {
      const r = await editarProyecto(proyecto.id, fd);
      if (!r.ok) return r.error;
      cerrar();
      router.refresh();
      toast("Cambios guardados");
    });
  };

  const borrar = () =>
    hacer(async () => {
      const r = await borrarProyecto(proyecto.id);
      if (!r.ok) return r.error;
      cerrar();
      toast(`Proyecto eliminado: ${proyecto.nombre}`);
      router.push("/proyectos");
    });

  const finalizar = () =>
    hacer(async () => {
      const r = await finalizarProyecto(proyecto.id);
      if (!r.ok) return r.error;
      cerrar();
      router.refresh();
      const { bajas, faltantes, omitidos } = r.data;
      let mensaje = `Proyecto finalizado: ${plural(bajas, "material descontado", "materiales descontados")}`;
      if (faltantes.length) mensaje += ` · ${plural(faltantes.length, "no alcanzó", "no alcanzaron")}`;
      if (omitidos.length) mensaje += ` · ${plural(omitidos.length, "estaba dado de baja", "estaban dados de baja")}`;
      toast(mensaje, {
        deshacer: async () => {
          const rr = await reabrirProyecto(proyecto.id);
          if (!rr.ok) return toast(rr.error);
          router.refresh();
          toast("Listo, quedó como antes");
        },
      });
    });

  const reabrir = () =>
    hacer(async () => {
      const r = await reabrirProyecto(proyecto.id);
      if (!r.ok) return r.error;
      cerrar();
      router.refresh();
      toast("Proyecto reabierto: los materiales volvieron al inventario");
    });

  const activos = materiales.filter((m) => !m.item.dado_de_baja_en);
  const descontado = materiales.reduce((s, m) => s + (m.descontado > 0 ? 1 : 0), 0);

  const avisoError = error ? (
    <p role="alert" className="m-0 font-semibold text-red">
      {error}
    </p>
  ) : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {abierto ? (
        <button
          type="button"
          className="btn btn-pri"
          onClick={() => setModal("finalizar")}
          disabled={!activos.length}
          title={activos.length ? undefined : "Agregá materiales primero"}
        >
          Finalizar y descontar
        </button>
      ) : (
        <button type="button" className="btn" onClick={() => setModal("reabrir")}>
          Reabrir
        </button>
      )}
      <button type="button" className="btn" onClick={() => setModal("editar")}>
        Editar
      </button>
      <button type="button" className="btn btn-danger" onClick={() => setModal("borrar")}>
        Eliminar
      </button>

      <Modal abierto={modal === "editar"} onCerrar={cerrar} titulo="Editar proyecto">
        <form onSubmit={editar} className="grid gap-3.5">
          <CamposProyecto proyecto={proyecto} />
          {avisoError}
          <div className="mt-1.5 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={cerrar}>
              Cancelar
            </button>
            <button className="btn btn-pri" disabled={pendiente}>
              {pendiente ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal abierto={modal === "borrar"} onCerrar={cerrar} titulo={`¿Eliminar «${proyecto.nombre}»?`}>
        <p className="m-0">
          Se borra el proyecto y su lista de materiales.
          {!abierto && descontado
            ? " Lo que ya se descontó queda descontado y sigue en el historial de bajas."
            : " No se descuenta nada del inventario."}
        </p>
        {avisoError}
        <div className="mt-1.5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={cerrar}>
            Cancelar
          </button>
          <button type="button" className="btn btn-danger" onClick={borrar} disabled={pendiente}>
            Eliminar
          </button>
        </div>
      </Modal>

      <Modal abierto={modal === "finalizar"} onCerrar={cerrar} titulo="¿Finalizar el proyecto?">
        <p className="m-0">Se descuenta del inventario:</p>
        <ul className="m-0 grid gap-1.5 pl-5">
          {materiales.map((m) => {
            const hay = Number(m.item.cantidad);
            const u = m.item.unidad;
            if (m.item.dado_de_baja_en) {
              return (
                <li key={m.item.id} className="text-mute">
                  {m.item.nombre}: está dado de baja, no se descuenta
                </li>
              );
            }
            return (
              <li key={m.item.id}>
                <b>{m.item.nombre}</b>: −{cant(Math.min(m.asignado, hay), u)}{" "}
                {m.asignado > hay ? (
                  <span className="font-semibold text-red">
                    (solo hay {cant(hay, u)}: faltan {cant(m.asignado - hay, u)})
                  </span>
                ) : (
                  <span className="text-mute">(quedan {cant(hay - m.asignado, u)})</span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="m-0 text-sm text-mute">
          Cada material queda en el historial de bajas como «consumido» en este proyecto. Si te equivocás, lo
          podés reabrir y vuelve todo.
        </p>
        {avisoError}
        <div className="mt-1.5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={cerrar}>
            Cancelar
          </button>
          <button type="button" className="btn btn-pri" onClick={finalizar} disabled={pendiente}>
            {pendiente ? "Descontando…" : "Finalizar y descontar"}
          </button>
        </div>
      </Modal>

      <Modal abierto={modal === "reabrir"} onCerrar={cerrar} titulo="¿Reabrir el proyecto?">
        <p className="m-0">
          Lo que se descontó al finalizarlo vuelve al inventario y el proyecto queda abierto para cambiar los
          materiales.
        </p>
        {avisoError}
        <div className="mt-1.5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={cerrar}>
            Cancelar
          </button>
          <button type="button" className="btn btn-pri" onClick={reabrir} disabled={pendiente}>
            Reabrir
          </button>
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Materiales del proyecto
// ---------------------------------------------------------------------------

export function MaterialesProyecto({
  proyecto,
  materiales,
  disponibles,
}: {
  proyecto: Proyecto;
  materiales: MaterialAsignado[];
  disponibles: MaterialDisponible[];
}) {
  const abierto = proyecto.estado === "abierto";
  const asignados = new Map(materiales.map((m) => [m.item.id, m.asignado]));

  return (
    <section>
      <div className="mt-7 mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 flex items-baseline gap-2 text-[17px] font-bold">
          Materiales <span className="font-medium text-mute">{materiales.length}</span>
        </h3>
        {abierto ? <BotonAgregarMaterial proyectoId={proyecto.id} disponibles={disponibles} asignados={asignados} /> : null}
      </div>

      {materiales.length ? (
        <ul className="m-0 list-none border-t border-line p-0">
          {materiales.map((m) => (
            <FilaMaterial key={m.item.id} proyectoId={proyecto.id} material={m} abierto={abierto} />
          ))}
        </ul>
      ) : (
        <p className="empty">
          {abierto
            ? "Todavía no tiene materiales. Agregá lo que vas a usar: se descuenta del inventario cuando lo finalices."
            : "Este proyecto no tenía materiales."}
        </p>
      )}
    </section>
  );
}

function FilaMaterial({
  proyectoId,
  material: m,
  abierto,
}: {
  proyectoId: string;
  material: MaterialAsignado;
  abierto: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const ubicaciones = useUbicaciones();
  const [pendiente, startTransition] = useTransition();
  const it = m.item;
  const hay = Number(it.cantidad);
  const u = it.unidad;
  const ruta = ubicaciones.find((x) => x.id === it.ubicacion_id)?.ruta ?? "Sin ubicación";

  function guardar(valor: string) {
    const nuevo = Number(valor.trim().replace(",", "."));
    if (valor.trim() === "" || nuevo === m.asignado) return;
    startTransition(async () => {
      const r = await fijarMaterial(proyectoId, it.id, valor);
      if (!r.ok) return toast(r.error);
      router.refresh();
      toast(r.data.cantidad ? `${it.nombre}: ${cant(r.data.cantidad, u)}` : `Quitado: ${it.nombre}`);
    });
  }

  function quitar() {
    const antes = m.asignado;
    startTransition(async () => {
      const r = await fijarMaterial(proyectoId, it.id, 0);
      if (!r.ok) return toast(r.error);
      router.refresh();
      toast(`Quitado: ${it.nombre}`, {
        deshacer: async () => {
          const rr = await fijarMaterial(proyectoId, it.id, antes);
          if (!rr.ok) return toast(rr.error);
          router.refresh();
        },
      });
    });
  }

  const meta: React.ReactNode[] = [];
  if (it.dado_de_baja_en) {
    meta.push(<span className="font-bold text-red">Dado de baja</span>);
  } else if (abierto) {
    meta.push(`Hay ${cant(hay, u)}`);
    if (m.asignado > hay) meta.push(<span className="font-bold text-red">Faltan {cant(m.asignado - hay, u)}</span>);
  } else {
    meta.push(`Descontado ${cant(m.descontado, u)}`);
    if (m.descontado < m.asignado) {
      meta.push(<span className="font-bold text-red">no alcanzó: faltaron {cant(m.asignado - m.descontado, u)}</span>);
    }
  }
  meta.push(ruta);

  return (
    <li className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-x-3 border-b border-line py-2.5 sm:grid-cols-[56px_minmax(0,1fr)_auto]">
      <span className="grid size-12 place-items-center overflow-hidden rounded-[10px] border border-line bg-surf text-mute sm:size-14">
        {it.foto ? <img src={it.foto.thumb} alt="" loading="lazy" className="size-full object-cover" /> : <IconoMaterial />}
      </span>
      <div className="grid gap-0.5 py-1.5">
        <span className="text-base font-bold">{it.nombre}</span>
        <span className="text-sm text-mute">
          {meta.map((x, i) => (
            <span key={i}>
              {i > 0 ? " · " : null}
              {x}
            </span>
          ))}
        </span>
      </div>
      <div className="col-start-2 flex items-center gap-1.5 whitespace-nowrap tabular-nums sm:col-start-auto">
        {abierto ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                // Enter: sacar el foco guarda (por onBlur), así no se guarda dos veces.
                e.currentTarget.querySelector("input")?.blur();
              }}
              className="flex items-center gap-1.5"
            >
              <label className="sr-only" htmlFor={`cant-${it.id}`}>
                Cantidad de {it.nombre} para el proyecto
              </label>
              <input
                id={`cant-${it.id}`}
                // Con la key, el campo vuelve a mostrar lo guardado después de refrescar.
                key={m.asignado}
                name="cantidad"
                inputMode="decimal"
                defaultValue={String(m.asignado).replace(".", ",")}
                onBlur={(e) => guardar(e.currentTarget.value)}
                disabled={pendiente}
                className="w-24 text-right"
              />
              <span className="min-w-8">{u ?? ""}</span>
            </form>
            <button
              type="button"
              onClick={quitar}
              disabled={pendiente}
              aria-label={`Quitar ${it.nombre} del proyecto`}
              className="size-11 rounded-[10px] border border-line2 bg-surf text-xl leading-none"
            >
              ×
            </button>
          </>
        ) : (
          <span>
            <b>{formatoCantidad(m.asignado)}</b> {u ?? ""}
          </span>
        )}
      </div>
    </li>
  );
}

function BotonAgregarMaterial({
  proyectoId,
  disponibles,
  asignados,
}: {
  proyectoId: string;
  disponibles: MaterialDisponible[];
  asignados: Map<string, number>;
}) {
  const router = useRouter();
  const toast = useToast();
  const ubicaciones = useUbicaciones();
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [elegido, setElegido] = useState<MaterialDisponible | null>(null);
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const buscador = useRef<HTMLInputElement>(null);

  const lista = useMemo(() => {
    const q = normalizar(filtro.trim());
    return q ? disponibles.filter((d) => normalizar(d.nombre).includes(q)) : disponibles;
  }, [filtro, disponibles]);
  const MAX = 60;

  function cerrar() {
    setAbierto(false);
    setFiltro("");
    setElegido(null);
    setError(undefined);
  }

  function agregar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!elegido) return;
    const valor = String(new FormData(e.currentTarget).get("cantidad") ?? "");
    const m = elegido;
    setError(undefined);
    startTransition(async () => {
      const r = await fijarMaterial(proyectoId, m.id, valor, true);
      if (!r.ok) return setError(r.error);
      router.refresh();
      toast(`Agregado: ${m.nombre} (${cant(r.data.cantidad, m.unidad)} en total)`);
      // Queda abierto para seguir agregando.
      setElegido(null);
      setFiltro("");
      buscador.current?.focus();
    });
  }

  return (
    <>
      <button type="button" className="btn btn-pri" onClick={() => setAbierto(true)}>
        + Material
      </button>
      <Modal abierto={abierto} onCerrar={cerrar} titulo="Agregar material">
        {!disponibles.length ? (
          <p className="empty m-0">No tenés materiales cargados. Creá uno con «+ Ítem» (tipo Material).</p>
        ) : elegido ? (
          <form onSubmit={agregar} className="grid gap-3.5">
            <p className="m-0">
              <b>{elegido.nombre}</b> · hay {cant(elegido.cantidad, elegido.unidad)}
              {asignados.has(elegido.id) ? (
                <> · ya tiene {cant(asignados.get(elegido.id)!, elegido.unidad)} en este proyecto (se suma)</>
              ) : null}
            </p>
            <label className="grid gap-1.5 text-sm font-semibold">
              ¿Cuánto vas a usar? {elegido.unidad ? `(${elegido.unidad})` : ""}
              <input name="cantidad" inputMode="decimal" required autoFocus autoComplete="off" />
            </label>
            {error ? (
              <p role="alert" className="m-0 font-semibold text-red">
                {error}
              </p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" onClick={() => setElegido(null)}>
                Elegir otro
              </button>
              <button className="btn btn-pri" disabled={pendiente}>
                {pendiente ? "Agregando…" : "Agregar"}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-3">
            <label className="grid gap-1.5 text-sm font-semibold">
              Buscar material
              <input
                ref={buscador}
                type="search"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                autoFocus
                autoComplete="off"
                placeholder="Ej.: tornillos"
              />
            </label>
            {lista.length ? (
              <ul className="m-0 grid max-h-[50dvh] list-none overflow-y-auto border-t border-line p-0">
                {lista.slice(0, MAX).map((d) => (
                  <li key={d.id} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => setElegido(d)}
                      className="grid min-h-11 w-full gap-0.5 px-1 py-2 text-left hover:bg-surf"
                    >
                      <span className="font-bold">{d.nombre}</span>
                      <span className="text-sm text-mute">
                        Hay {cant(d.cantidad, d.unidad)} ·{" "}
                        {ubicaciones.find((x) => x.id === d.ubicacion_id)?.ruta ?? "Sin ubicación"}
                        {asignados.has(d.id) ? ` · ya en el proyecto: ${cant(asignados.get(d.id)!, d.unidad)}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-mute">No hay materiales con ese nombre.</p>
            )}
            {lista.length > MAX ? (
              <p className="m-0 text-sm text-mute">Hay {lista.length - MAX} más: escribí para filtrar.</p>
            ) : null}
            <div className="flex justify-end">
              <button type="button" className="btn" onClick={cerrar}>
                Listo
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
