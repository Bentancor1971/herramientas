"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cambiarPrestado, sumarCantidad } from "@/app/(app)/acciones/items";
import { IconoHerramienta, IconoMaterial } from "@/components/iconos";
import { ItemModal } from "@/components/item-form";
import { CabeceraSeleccion, MarcaSeleccion } from "@/components/seleccion";
import { SeleccionItems, useSeleccionItems } from "@/components/seleccion-items";
import { useToast } from "@/components/toast";
import { useUbicaciones } from "@/components/ubicaciones-context";
import {
  estaParaReponer,
  formatoCantidad,
  formatoFecha,
  textoCategoria,
  textoEstado,
  type ItemVista,
} from "@/lib/items";

/**
 * Fila de un ítem: miniatura, nombre, datos (tipo, ruta, prestado, reponer) y cantidad.
 * Tocar la foto o el nombre abre la ficha. Los materiales tienen − / + que actualizan al instante
 * (optimista) y se guardan en segundo plano.
 */
export function ItemFila({
  item,
  mostrarRuta = false,
  conDevuelto = false,
  mostrarNotas = false,
}: {
  item: ItemVista;
  mostrarRuta?: boolean;
  /** Muestra el botón "Devuelto" (en la lista de prestados). */
  conDevuelto?: boolean;
  /** Muestra las notas (en la búsqueda, para ver por qué apareció). */
  mostrarNotas?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [, startTransition] = useTransition();
  const toast = useToast();
  const ubicaciones = useUbicaciones();

  const [cantidad, sumarOptimista] = useOptimistic(Number(item.cantidad), (c: number, d: number) =>
    Math.max(0, Math.round((c + d) * 100) / 100),
  );

  // En modo selección, tocar la fila la marca o desmarca en vez de abrir la ficha.
  const sel = useSeleccionItems();
  const seleccionando = !!sel?.activa;
  const marcado = !!sel?.ids.has(item.id);
  const tocar = () => (seleccionando ? sel?.alternar(item.id) : setAbierto(true));

  const esMaterial = item.tipo === "material";
  const reponer = estaParaReponer(item, cantidad);
  const ruta = mostrarRuta
    ? (ubicaciones.find((u) => u.id === item.ubicacion_id)?.ruta ?? "Sin ubicación")
    : null;

  function sumar(delta: number) {
    startTransition(async () => {
      sumarOptimista(delta);
      const r = await sumarCantidad(item.id, delta);
      if (!r.ok) toast(r.error);
    });
  }

  function devuelto() {
    const quien = item.prestado_a;
    const desde = item.prestado_desde;
    startTransition(async () => {
      const r = await cambiarPrestado(item.id, null);
      if (!r.ok) return toast(r.error);
      toast(`Devuelto: ${item.nombre}`, {
        deshacer: async () => {
          const rr = await cambiarPrestado(item.id, quien, desde);
          if (!rr.ok) toast(rr.error);
        },
      });
    });
  }

  const meta: React.ReactNode[] = [esMaterial ? "Material" : "Herramienta"];
  const categoria = textoCategoria(item.categoria);
  const estado = textoEstado(item.estado);
  if (categoria) meta.push(categoria);
  if (estado) meta.push(`Estado: ${estado.toLowerCase()}`);
  if (ruta) meta.push(ruta);
  if (item.prestado_a) {
    meta.push(
      <span className="font-semibold text-ink">
        Prestado a {item.prestado_a}
        {item.prestado_desde ? ` desde el ${formatoFecha(item.prestado_desde)}` : null}
      </span>,
    );
  }
  if (reponer) meta.push(<span className="font-bold text-red">Reponer · mínimo {formatoCantidad(item.stock_minimo)}</span>);

  return (
    <li
      className={`grid grid-cols-[48px_minmax(0,1fr)] items-center gap-x-3 border-b border-line py-2.5 sm:grid-cols-[56px_minmax(0,1fr)_auto] ${
        marcado ? "bg-surf" : ""
      }`}
    >
      <button
        type="button"
        onClick={tocar}
        aria-label={seleccionando ? `Seleccionar ${item.nombre}` : `Editar ${item.nombre}`}
        aria-pressed={seleccionando ? marcado : undefined}
        className="relative grid size-12 place-items-center overflow-hidden rounded-[10px] border border-line bg-surf p-0 text-mute sm:size-14"
      >
        {seleccionando ? <MarcaSeleccion marcado={marcado} className="absolute top-1 left-1 z-10" /> : null}
        {item.foto ? (
          <img src={item.foto.thumb} alt="" loading="lazy" className="size-full object-cover" />
        ) : esMaterial ? (
          <IconoMaterial />
        ) : (
          <IconoHerramienta />
        )}
      </button>

      <button
        type="button"
        onClick={tocar}
        aria-pressed={seleccionando ? marcado : undefined}
        className="grid gap-0.5 py-1.5 text-left"
      >
        <span className="text-base font-bold">{item.nombre}</span>
        <span className="text-sm text-mute">
          {meta.map((m, i) => (
            <span key={i}>
              {i > 0 ? " · " : null}
              {m}
            </span>
          ))}
        </span>
        {mostrarNotas && item.notas ? (
          <span className="line-clamp-2 text-sm text-mute italic">{item.notas}</span>
        ) : null}
      </button>

      <div className="col-start-2 flex items-center gap-1.5 whitespace-nowrap tabular-nums sm:col-start-auto">
        {esMaterial && !seleccionando ? (
          <button
            type="button"
            onClick={() => sumar(-1)}
            disabled={cantidad <= 0}
            aria-label={`Restar uno a ${item.nombre}`}
            className="size-11 rounded-[10px] border border-line2 bg-surf text-xl leading-none disabled:opacity-40"
          >
            −
          </button>
        ) : null}
        <span aria-live="polite" className="sm:min-w-14 sm:text-right">
          <b className={reponer ? "text-red" : undefined}>{formatoCantidad(cantidad)}</b> {item.unidad ?? ""}
        </span>
        {conDevuelto && item.prestado_a && !seleccionando ? (
          <button type="button" className="btn ml-1" onClick={devuelto}>
            Devuelto
          </button>
        ) : null}
        {esMaterial && !seleccionando ? (
          <button
            type="button"
            onClick={() => sumar(1)}
            aria-label={`Sumar uno a ${item.nombre}`}
            className="size-11 rounded-[10px] border border-line2 bg-surf text-xl leading-none"
          >
            +
          </button>
        ) : null}
      </div>

      <ItemModal abierto={abierto} onCerrar={() => setAbierto(false)} item={item} />
    </li>
  );
}

/**
 * Lista de ítems con su título y el botón "Seleccionar" (cambios en bloque).
 * Si está adentro de un <SeleccionItems> comparte esa selección (Prestados: varias listas, una sola barra);
 * si no, tiene la suya.
 */
export function ListaItems(props: {
  items: ItemVista[];
  /** Título de la lista (va con el botón "Seleccionar" a la derecha). */
  titulo?: React.ReactNode;
  mostrarRuta?: boolean;
  conDevuelto?: boolean;
  mostrarNotas?: boolean;
}) {
  const sel = useSeleccionItems();
  if (!sel) {
    return (
      <SeleccionItems>
        <ListaItems {...props} />
      </SeleccionItems>
    );
  }

  const { items, titulo, mostrarRuta = false, conDevuelto = false, mostrarNotas = false } = props;
  return (
    <>
      <CabeceraSeleccion titulo={titulo} sel={sel} ids={items.map((it) => it.id)} />
      <ul className="m-0 list-none border-t border-line p-0">
        {items.map((it) => (
          <ItemFila
            key={it.id}
            item={it}
            mostrarRuta={mostrarRuta}
            conDevuelto={conDevuelto}
            mostrarNotas={mostrarNotas}
          />
        ))}
      </ul>
    </>
  );
}
