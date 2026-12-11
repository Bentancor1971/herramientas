"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { purgarFotos } from "@/app/(app)/acciones/fotos";
import { borrarItem, crearItem, editarItem, restaurarItem } from "@/app/(app)/acciones/items";
import { useUbicacionActual } from "@/components/arbol";
import { FormularioBaja } from "@/components/baja-form";
import { FotoCampo } from "@/components/foto-campo";
import { Modal } from "@/components/modal";
import { SelectUbicacion } from "@/components/select-ubicacion";
import { useToast } from "@/components/toast";
import { aplicarCambioFoto, type CambioFoto } from "@/lib/fotos-cliente";
import { CATEGORIAS, ESTADOS, hoyUY, type ItemVista } from "@/lib/items";

/** Modal para crear o editar un ítem (con foto). Con `item` edita; sin `item` crea. */
export function ItemModal({
  abierto,
  onCerrar,
  item,
  ubicacionDefault = null,
  nombreDefault = "",
}: {
  abierto: boolean;
  onCerrar: () => void;
  item?: ItemVista;
  ubicacionDefault?: string | null;
  nombreDefault?: string;
}) {
  // La ficha y el formulario de baja son dos pasos del mismo modal: "Dar de baja…" cambia de uno al otro.
  const [modo, setModo] = useState<"ficha" | "baja">("ficha");
  const cerrar = () => {
    setModo("ficha");
    onCerrar();
  };

  return (
    <>
      <Modal abierto={abierto && modo === "ficha"} onCerrar={cerrar} titulo={item ? "Editar ítem" : "Nuevo ítem"}>
        {/* Se monta de nuevo cada vez que se abre: arranca con los datos frescos. */}
        {abierto && modo === "ficha" ? (
          <Formulario
            item={item}
            ubicacionDefault={ubicacionDefault}
            nombreDefault={nombreDefault}
            onCerrar={cerrar}
            onDarDeBaja={item ? () => setModo("baja") : undefined}
          />
        ) : null}
      </Modal>
      {item ? (
        <Modal abierto={abierto && modo === "baja"} onCerrar={cerrar} titulo="Dar de baja">
          {abierto && modo === "baja" ? <FormularioBaja item={item} onCerrar={cerrar} /> : null}
        </Modal>
      ) : null}
    </>
  );
}

/** Lo último elegido al crear un ítem (tipo, categoría, estado): el próximo ítem nuevo arranca igual. */
const CLAVE_ULTIMO = "taller:ultimo-item";
type Ultimo = { tipo: string; categoria: string | null; estado: string | null };

function leerUltimo(): Ultimo {
  const base: Ultimo = { tipo: "herramienta", categoria: null, estado: null };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_ULTIMO) ?? "null");
    return {
      tipo: g?.tipo === "material" ? "material" : "herramienta",
      categoria: CATEGORIAS.some(([v]) => v === g?.categoria) ? g.categoria : null,
      estado: ESTADOS.some(([v]) => v === g?.estado) ? g.estado : null,
    };
  } catch {
    return base;
  }
}

function guardarUltimo(u: Ultimo) {
  try {
    localStorage.setItem(CLAVE_ULTIMO, JSON.stringify(u));
  } catch {
    // Sin localStorage (modo privado, etc.): no pasa nada, solo no se recuerda.
  }
}

function Formulario({
  item,
  ubicacionDefault,
  nombreDefault,
  onCerrar,
  onDarDeBaja,
}: {
  item?: ItemVista;
  ubicacionDefault: string | null;
  nombreDefault: string;
  onCerrar: () => void;
  onDarDeBaja?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  // Editando: lo que tiene el ítem. Nuevo: lo último que se eligió al crear.
  const [inicial] = useState<Ultimo>(() =>
    item ? { tipo: item.tipo, categoria: item.categoria, estado: item.estado } : leerUltimo(),
  );
  const [tipo, setTipo] = useState(inicial.tipo);
  const [categoria, setCategoria] = useState(inicial.categoria);
  const [estado, setEstado] = useState(inicial.estado);
  // La fecha del préstamo aparece cuando hay a quién (y arranca en hoy si no tenía).
  const [prestadoA, setPrestadoA] = useState(item?.prestado_a ?? "");
  // Un préstamo viejo sin fecha queda sin fecha (no se inventa); uno nuevo arranca en hoy.
  const [desde] = useState(() => (item?.prestado_a ? (item.prestado_desde ?? "") : hoyUY()));
  const [foto, setFoto] = useState<CambioFoto>({ tipo: "igual" });
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const esMaterial = tipo === "material";

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nombre = String(fd.get("nombre") ?? "").trim();
    setError(undefined);
    startTransition(async () => {
      const r = item ? await editarItem(item.id, fd) : await crearItem(fd);
      if (!r.ok) return setError(r.error);
      const id = item ? item.id : (r.data as { id: string }).id;
      if (!item) guardarUltimo({ tipo, categoria, estado });
      const errFoto = foto.tipo === "igual" ? null : await aplicarCambioFoto("item", id, foto);
      onCerrar();
      router.refresh();
      toast(
        errFoto ? `Se guardó, pero la foto no: ${errFoto}` : item ? "Cambios guardados" : `Agregado: ${nombre}`,
      );
    });
  }

  function eliminar() {
    if (!item) return;
    setError(undefined);
    startTransition(async () => {
      const r = await borrarItem(item.id);
      if (!r.ok) return setError(r.error);
      onCerrar();
      const borrado = r.data.item;
      toast(`Eliminado: ${borrado.nombre}`, {
        deshacer: async () => {
          const rr = await restaurarItem(borrado);
          if (!rr.ok) return toast(rr.error);
          router.refresh();
          toast("Listo, quedó como antes");
        },
        alVencer: () => {
          if (borrado.foto_path) void purgarFotos([borrado.foto_path]);
        },
      });
    });
  }

  const num = (n: number | null | undefined) => (n == null ? "" : String(n));

  return (
    <form onSubmit={guardar} className="grid gap-3.5">
      <label className="grid gap-1.5 text-sm font-semibold">
        Nombre
        <input
          name="nombre"
          required
          maxLength={160}
          defaultValue={item?.nombre ?? nombreDefault}
          autoComplete="off"
          placeholder="Ej.: Llave francesa"
          autoFocus={!item}
        />
      </label>

      <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold">Tipo</legend>
        {(
          [
            ["herramienta", "Herramienta"],
            ["material", "Material o consumible"],
          ] as const
        ).map(([valor, texto]) => (
          <label key={valor} className="block">
            <input
              type="radio"
              name="tipo"
              value={valor}
              checked={tipo === valor}
              onChange={() => setTipo(valor)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-line2 px-3.5 font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {texto}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <Opciones nombre="categoria" titulo="Categoría" opciones={CATEGORIAS} valor={categoria} onCambio={setCategoria} />
        <Opciones nombre="estado" titulo="Estado" opciones={ESTADOS} valor={estado} onCambio={setEstado} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-semibold">
          Cantidad
          <input name="cantidad" inputMode="decimal" defaultValue={num(item?.cantidad ?? 1)} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Unidad
          <input name="unidad" maxLength={30} placeholder="unid., m, kg" defaultValue={item?.unidad ?? ""} />
        </label>
        {esMaterial ? (
          <label className="col-span-2 grid gap-1.5 text-sm font-semibold sm:col-span-1">
            Avisar al llegar a
            <input
              name="stock_minimo"
              inputMode="decimal"
              placeholder="Opcional"
              defaultValue={num(item?.stock_minimo)}
            />
          </label>
        ) : null}
      </div>

      <label className="grid gap-1.5 text-sm font-semibold">
        Ubicación
        <SelectUbicacion name="ubicacion_id" defaultValue={item ? item.ubicacion_id : ubicacionDefault} />
      </label>

      <div className={`grid gap-2.5 ${prestadoA.trim() ? "sm:grid-cols-[minmax(0,1fr)_auto]" : ""}`}>
        <label className="grid gap-1.5 text-sm font-semibold">
          Prestado a
          <input
            name="prestado_a"
            maxLength={80}
            placeholder="A nadie"
            value={prestadoA}
            onChange={(e) => setPrestadoA(e.target.value)}
          />
        </label>
        {prestadoA.trim() ? (
          <label className="grid gap-1.5 text-sm font-semibold">
            Desde
            <input name="prestado_desde" type="date" defaultValue={desde} max={hoyUY()} />
          </label>
        ) : null}
      </div>

      <label className="grid gap-1.5 text-sm font-semibold">
        Notas
        <textarea
          name="notas"
          rows={2}
          maxLength={2000}
          placeholder="Accesorios, medidas, dónde están las piezas…"
          defaultValue={item?.notas ?? ""}
        />
      </label>

      <FotoCampo urlActual={item?.foto?.thumb} cambio={foto} onCambio={setFoto} />

      {error ? (
        <p role="alert" className="m-0 font-semibold text-red">
          {error}
        </p>
      ) : null}

      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {item ? (
          <>
            {onDarDeBaja ? (
              <button type="button" className="btn btn-danger" onClick={onDarDeBaja} disabled={pendiente}>
                Dar de baja…
              </button>
            ) : null}
            <button
              type="button"
              className="link text-mute"
              onClick={eliminar}
              disabled={pendiente}
              title="Borra el ítem sin dejar historial (para cargas equivocadas)"
            >
              Eliminar
            </button>
          </>
        ) : null}
        <span className="flex-1" />
        <button type="button" className="btn" onClick={onCerrar}>
          Cancelar
        </button>
        <button className="btn btn-pri" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

/**
 * Grupo de opciones opcional (una sola a la vez), con tilde en la elegida.
 * Tocar la que ya está elegida la desmarca. Sin elegir, el campo va vacío.
 */
function Opciones({
  nombre,
  titulo,
  opciones,
  valor,
  onCambio,
}: {
  nombre: string;
  titulo: string;
  opciones: readonly (readonly [string, string])[];
  valor: string | null;
  onCambio: (v: string | null) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
      <legend className="mb-1.5 text-sm font-semibold">{titulo}</legend>
      {/* Para que el formulario mande "" cuando no hay ninguna elegida. */}
      {valor == null ? <input type="hidden" name={nombre} value="" /> : null}
      {opciones.map(([v, texto]) => {
        const elegida = valor === v;
        return (
          <label key={v} className="block">
            <input
              type="radio"
              name={nombre}
              value={v}
              checked={elegida}
              onChange={() => {}}
              onClick={() => onCambio(elegida ? null : v)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-line2 px-3.5 font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {elegida ? (
                <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0">
                  <path
                    d="M3 8.5l3.2 3L13 4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
              {texto}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Botón "+ Ítem". Si no se pasa `ubicacionId`, propone la ubicación que se está viendo. */
export function BotonNuevoItem({
  ubicacionId,
  nombre,
  children,
  className = "btn btn-pri",
}: {
  ubicacionId?: string | null;
  nombre?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const actual = useUbicacionActual();
  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>
        {children}
      </button>
      <ItemModal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        ubicacionDefault={ubicacionId === undefined ? actual : ubicacionId}
        nombreDefault={nombre}
      />
    </>
  );
}
