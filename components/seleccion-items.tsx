"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useState, useTransition } from "react";
import {
  type CambiosItems,
  cambiarItems,
  deshacerCambioItems,
  eliminarItems,
  personasConPrestamos,
} from "@/app/(app)/acciones/bloque";
import { purgarFotos } from "@/app/(app)/acciones/fotos";
import { restaurarItems } from "@/app/(app)/acciones/items";
import { Modal } from "@/components/modal";
import { BarraSeleccion, ErrorAccion, PieAccion, type Seleccion, useSeleccion } from "@/components/seleccion";
import { useToast } from "@/components/toast";
import { useUbicaciones } from "@/components/ubicaciones-context";
import { CATEGORIAS, ESTADOS, hoyUY } from "@/lib/items";
import { plural } from "@/lib/ubicaciones";

type Ctx = Seleccion & { prestados: boolean };
const SeleccionItemsContext = createContext<Ctx | null>(null);

/** Selección de ítems compartida por las listas que estén adentro (por ejemplo, los grupos de Prestados). */
export function SeleccionItems({ children, prestados = false }: { children: React.ReactNode; prestados?: boolean }) {
  const sel = useSeleccion();
  return (
    <SeleccionItemsContext.Provider value={{ ...sel, prestados }}>
      {children}
      {sel.activa ? <BarraItems sel={sel} prestados={prestados} /> : null}
    </SeleccionItemsContext.Provider>
  );
}

export const useSeleccionItems = () => useContext(SeleccionItemsContext);

type Accion = "mover" | "prestar" | "cambiar" | "eliminar" | null;

const items = (n: number) => plural(n, "ítem", "ítems");

function BarraItems({ sel, prestados }: { sel: Seleccion; prestados: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [accion, setAccion] = useState<Accion>(null);
  const [pendiente, startTransition] = useTransition();
  const n = sel.ids.size;
  const ids = [...sel.ids];
  const cerrar = () => setAccion(null);

  /** Aplica el cambio; si sale bien, sale del modo selección y ofrece deshacer. */
  async function aplicar(cambios: CambiosItems, mensaje: (n: number) => string): Promise<string | undefined> {
    const r = await cambiarItems(ids, cambios);
    if (!r.ok) return r.error;
    setAccion(null);
    sel.terminar();
    router.refresh();
    const { antes, cantidad } = r.data;
    toast(mensaje(cantidad), {
      deshacer: async () => {
        const rr = await deshacerCambioItems(antes);
        if (!rr.ok) return toast(rr.error);
        router.refresh();
        toast("Listo, quedó como antes");
      },
    });
  }

  function devueltos() {
    startTransition(async () => {
      const error = await aplicar({ prestado_a: null }, (c) => `Devueltos: ${items(c)}`);
      if (error) toast(error);
    });
  }

  async function eliminar(): Promise<string | undefined> {
    const r = await eliminarItems(ids);
    if (!r.ok) return r.error;
    setAccion(null);
    sel.terminar();
    router.refresh();
    const borrados = r.data.items;
    toast(`Eliminados: ${items(borrados.length)}`, {
      deshacer: async () => {
        const rr = await restaurarItems(borrados);
        if (!rr.ok) return toast(rr.error);
        router.refresh();
        toast("Listo, quedó como antes");
      },
      alVencer: () => {
        const fotos = borrados.map((b) => b.foto_path).filter((p): p is string => !!p);
        if (fotos.length) void purgarFotos(fotos);
      },
    });
  }

  const sinNada = n === 0 || pendiente;

  return (
    <>
      <BarraSeleccion
        texto={n ? `${items(n)} seleccionado${n === 1 ? "" : "s"}` : "Tocá los ítems"}
        onListo={sel.terminar}
      >
        <button type="button" className="btn" disabled={sinNada} onClick={() => setAccion("mover")}>
          Mover a…
        </button>
        {prestados ? (
          <button type="button" className="btn" disabled={sinNada} onClick={devueltos}>
            Devueltos
          </button>
        ) : null}
        <button type="button" className="btn" disabled={sinNada} onClick={() => setAccion("prestar")}>
          {prestados ? "Cambiar persona…" : "Prestar a…"}
        </button>
        <button type="button" className="btn" disabled={sinNada} onClick={() => setAccion("cambiar")}>
          Cambiar…
        </button>
        <button type="button" className="btn btn-danger" disabled={sinNada} onClick={() => setAccion("eliminar")}>
          Eliminar
        </button>
      </BarraSeleccion>

      <Modal abierto={accion === "mover"} onCerrar={cerrar} titulo={`Mover ${items(n)}`}>
        <FormMover
          onCancelar={cerrar}
          onAplicar={(ubicacion_id, nombre) => aplicar({ ubicacion_id }, (c) => `Movidos a ${nombre}: ${items(c)}`)}
        />
      </Modal>
      <Modal abierto={accion === "prestar"} onCerrar={cerrar} titulo={`Prestar ${items(n)}`}>
        <FormPrestar
          onCancelar={cerrar}
          onAplicar={(prestado_a, prestado_desde) =>
            aplicar({ prestado_a, prestado_desde }, (c) => `Prestados a ${prestado_a}: ${items(c)}`)
          }
          onDevueltos={prestados ? undefined : () => aplicar({ prestado_a: null }, (c) => `Devueltos: ${items(c)}`)}
        />
      </Modal>
      <Modal abierto={accion === "cambiar"} onCerrar={cerrar} titulo={`Cambiar ${items(n)}`}>
        <FormCambiar onCancelar={cerrar} onAplicar={(c) => aplicar(c, (k) => `Cambiados: ${items(k)}`)} />
      </Modal>
      <Modal abierto={accion === "eliminar"} onCerrar={cerrar} titulo={`¿Eliminar ${items(n)}?`}>
        <FormEliminar n={n} onCancelar={cerrar} onAplicar={eliminar} />
      </Modal>
    </>
  );
}

type Aplicar<A extends unknown[]> = (...args: A) => Promise<string | undefined>;

/** Envoltorio común: maneja el envío, lo pendiente y el error. */
function useEnvio() {
  const [error, setError] = useState<string>();
  const [pendiente, startTransition] = useTransition();
  const enviar = (fn: () => Promise<string | undefined>) => {
    setError(undefined);
    startTransition(async () => setError(await fn()));
  };
  return { error, pendiente, enviar };
}

function FormMover({ onCancelar, onAplicar }: { onCancelar: () => void; onAplicar: Aplicar<[string | null, string]> }) {
  const todas = useUbicaciones();
  const { error, pendiente, enviar } = useEnvio();

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get("destino") ?? "");
    const destino = v === "sin" ? null : v;
    const nombre = destino ? (todas.find((u) => u.id === destino)?.nombre ?? "la ubicación") : "Sin ubicación";
    enviar(() => onAplicar(destino, nombre));
  }

  return (
    <form onSubmit={guardar} className="grid gap-3.5">
      <label className="grid gap-1.5 text-sm font-semibold">
        A dónde van
        <select name="destino" required defaultValue="" autoFocus>
          <option value="" disabled>
            Elegí una ubicación…
          </option>
          <option value="sin">Sin ubicación</option>
          {todas.map((u) => (
            <option key={u.id} value={u.id}>
              {u.ruta}
            </option>
          ))}
        </select>
      </label>
      <ErrorAccion mensaje={error} />
      <PieAccion onCancelar={onCancelar} pendiente={pendiente} texto="Mover" />
    </form>
  );
}

function FormPrestar({
  onCancelar,
  onAplicar,
  onDevueltos,
}: {
  onCancelar: () => void;
  onAplicar: Aplicar<[string, string]>;
  onDevueltos?: Aplicar<[]>;
}) {
  const { error, pendiente, enviar } = useEnvio();
  const [personas, setPersonas] = useState<string[]>([]);

  useEffect(() => {
    let vigente = true;
    personasConPrestamos().then(
      (p) => vigente && setPersonas(p),
      () => {},
    );
    return () => {
      vigente = false;
    };
  }, []);

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const persona = String(fd.get("persona") ?? "").trim();
    const desde = String(fd.get("desde") ?? "") || hoyUY();
    enviar(() => onAplicar(persona, desde));
  }

  return (
    <form onSubmit={guardar} className="grid gap-3.5">
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="grid gap-1.5 text-sm font-semibold">
          A quién
          <input
            name="persona"
            required
            maxLength={80}
            list="personas-prestamo"
            autoComplete="off"
            placeholder="Nombre"
            autoFocus
          />
          <datalist id="personas-prestamo">
            {personas.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Desde
          <input name="desde" type="date" required defaultValue={hoyUY()} max={hoyUY()} />
        </label>
      </div>
      <ErrorAccion mensaje={error} />
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {onDevueltos ? (
          <button
            type="button"
            className="link text-mute"
            disabled={pendiente}
            onClick={() => enviar(onDevueltos)}
            title="Saca la marca de prestado a todos los seleccionados"
          >
            Marcar como devueltos
          </button>
        ) : null}
        <span className="flex-1" />
        <button type="button" className="btn" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="btn btn-pri" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Prestar"}
        </button>
      </div>
    </form>
  );
}

const NO_CAMBIAR = "";
const SIN_INDICAR = "-";

function FormCambiar({ onCancelar, onAplicar }: { onCancelar: () => void; onAplicar: Aplicar<[CambiosItems]> }) {
  const { error, pendiente, enviar } = useEnvio();
  const [tipo, setTipo] = useState(NO_CAMBIAR);
  const [categoria, setCategoria] = useState(NO_CAMBIAR);
  const [estado, setEstado] = useState(NO_CAMBIAR);
  const [aviso, setAviso] = useState<string>();

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cambios: CambiosItems = {};
    if (tipo !== NO_CAMBIAR) cambios.tipo = tipo as CambiosItems["tipo"];
    if (categoria !== NO_CAMBIAR) {
      cambios.categoria = categoria === SIN_INDICAR ? null : (categoria as CambiosItems["categoria"]);
    }
    if (estado !== NO_CAMBIAR) cambios.estado = estado === SIN_INDICAR ? null : (estado as CambiosItems["estado"]);
    if (!Object.keys(cambios).length) return setAviso("Elegí al menos un cambio");
    setAviso(undefined);
    enviar(() => onAplicar(cambios));
  }

  return (
    <form onSubmit={guardar} className="grid gap-3.5">
      <p className="m-0 text-sm text-mute">Solo se cambia lo que marques. “No cambiar” deja cada ítem como está.</p>
      <Grupo
        titulo="Tipo"
        valor={tipo}
        onCambio={setTipo}
        opciones={[
          [NO_CAMBIAR, "No cambiar"],
          ["herramienta", "Herramienta"],
          ["material", "Material o consumible"],
        ]}
      />
      {tipo === "herramienta" ? (
        <p className="-mt-2 mb-0 text-sm text-mute">Al pasar a herramienta se borra el “Avisar al llegar a”.</p>
      ) : null}
      <Grupo
        titulo="Categoría"
        valor={categoria}
        onCambio={setCategoria}
        opciones={[[NO_CAMBIAR, "No cambiar"], ...CATEGORIAS, [SIN_INDICAR, "Sin indicar"]]}
      />
      <Grupo
        titulo="Estado"
        valor={estado}
        onCambio={setEstado}
        opciones={[[NO_CAMBIAR, "No cambiar"], ...ESTADOS, [SIN_INDICAR, "Sin indicar"]]}
      />
      <ErrorAccion mensaje={aviso ?? error} />
      <PieAccion onCancelar={onCancelar} pendiente={pendiente} texto="Aplicar" />
    </form>
  );
}

/** Botones de opción (uno solo a la vez), con el mismo aspecto que "Tipo" en la ficha. */
function Grupo({
  titulo,
  valor,
  onCambio,
  opciones,
}: {
  titulo: string;
  valor: string;
  onCambio: (v: string) => void;
  opciones: readonly (readonly [string, string])[];
}) {
  const nombre = useId();
  return (
    <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0">
      <legend className="mb-1.5 text-sm font-semibold">{titulo}</legend>
      {opciones.map(([v, texto]) => (
        <label key={v || "no"} className="block">
          <input
            type="radio"
            name={nombre}
            value={v}
            checked={valor === v}
            onChange={() => onCambio(v)}
            className="peer sr-only"
          />
          <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-line2 px-3.5 font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
            {texto}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function FormEliminar({ n, onCancelar, onAplicar }: { n: number; onCancelar: () => void; onAplicar: Aplicar<[]> }) {
  const { error, pendiente, enviar } = useEnvio();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        enviar(onAplicar);
      }}
      className="grid gap-3.5"
    >
      <p className="m-0">
        Se borran {n === 1 ? "el ítem seleccionado" : `los ${n} ítems seleccionados`} sin dejar historial (es para
        cargas equivocadas). Si los usaste o se rompieron, mejor dalos de baja uno por uno.
      </p>
      <p className="m-0 text-sm text-mute">Vas a poder deshacerlo durante unos segundos.</p>
      <ErrorAccion mensaje={error} />
      <PieAccion onCancelar={onCancelar} pendiente={pendiente} texto="Eliminar" peligro />
    </form>
  );
}
