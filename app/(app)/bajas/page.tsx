import type { Metadata } from "next";
import Link from "next/link";
import { BotonAnularBaja } from "@/components/boton-anular-baja";
import { MigasTodo } from "@/components/volver";
import { esMotivo, formatoFecha, MOTIVOS, textoMotivo, type BajaVista } from "@/lib/bajas";
import { historialBajas, LIMITE_HISTORIAL } from "@/lib/datos";
import { formatoCantidad } from "@/lib/items";

export const metadata: Metadata = { title: "Historial de bajas" };

type Props = { searchParams: Promise<{ motivo?: string; ver?: string }> };

/** Historial de bajas: filtrable por motivo o por "fuera de inventario" (bajas totales). */
export default async function BajasPage({ searchParams }: Props) {
  const sp = await searchParams;
  const motivo = esMotivo(sp.motivo) ? sp.motivo : undefined;
  const soloTotales = !motivo && sp.ver === "fuera";
  const bajas = await historialBajas({ motivo, soloTotales });

  const filtros = [
    { href: "/bajas", texto: "Todas", activo: !motivo && !soloTotales },
    { href: "/bajas?ver=fuera", texto: "Fuera de inventario", activo: soloTotales },
    ...MOTIVOS.map((m) => ({ href: `/bajas?motivo=${m.valor}`, texto: m.texto, activo: motivo === m.valor })),
  ];

  return (
    <>
      <MigasTodo />
      <h2 className="h-page m-0">
        Historial de bajas <span className="font-medium text-mute">{bajas.length}</span>
      </h2>
      <p className="mt-2 mb-4 max-w-prose text-mute">
        Todo lo que se descontó o salió del inventario. Para dar de baja algo, abrí su ficha y tocá{" "}
        <b className="text-ink">Dar de baja…</b>; para descontar los materiales de un trabajo, usá{" "}
        <Link href="/proyectos" className="font-semibold text-ink underline">
          Proyectos
        </Link>
        .
      </p>

      <nav aria-label="Filtrar" className="mb-4 flex flex-wrap gap-2">
        {filtros.map((f) => (
          <Link
            key={f.href}
            href={f.href}
            aria-current={f.activo ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-3.5 font-semibold no-underline ${
              f.activo ? "border-ink bg-ink text-bg" : "border-line2 text-ink"
            }`}
          >
            {f.texto}
          </Link>
        ))}
      </nav>

      {bajas.length ? (
        <>
          <ul className="m-0 list-none border-t border-line p-0">
            {bajas.map((b) => (
              <FilaBaja key={b.id} baja={b} />
            ))}
          </ul>
          {bajas.length === LIMITE_HISTORIAL ? (
            <p className="mt-3 text-sm text-mute">Se muestran las últimas {LIMITE_HISTORIAL}.</p>
          ) : null}
        </>
      ) : (
        <p className="empty">
          {motivo || soloTotales ? "No hay bajas con ese filtro." : "Todavía no diste de baja nada."}
        </p>
      )}
    </>
  );
}

function FilaBaja({ baja: b }: { baja: BajaVista }) {
  const total = b.tipo === "total";
  const cantidad = Number(b.cantidad);
  const meta: React.ReactNode[] = [formatoFecha(b.creado_en), textoMotivo(b.motivo)];
  if (b.proyecto_id && b.proyecto_nombre) {
    meta.push(
      <Link href={`/proyectos/${b.proyecto_id}`} className="font-semibold text-ink underline">
        Proyecto {b.proyecto_nombre}
      </Link>,
    );
  }
  if (!b.item_id) meta.push("el ítem ya se eliminó");

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-b border-line py-2.5">
      <div className="grid gap-0.5">
        <span className="text-base font-bold">{b.item_nombre}</span>
        <span className="text-sm text-mute">
          {meta.map((m, i) => (
            <span key={i}>
              {i > 0 ? " · " : null}
              {m}
            </span>
          ))}
        </span>
        {b.nota ? <span className="text-sm text-mute italic">{b.nota}</span> : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 tabular-nums">
        {total ? (
          <span className="text-sm font-bold text-red">Fuera de inventario</span>
        ) : (
          <b className="whitespace-nowrap">
            −{formatoCantidad(cantidad)} {b.unidad ?? ""}
          </b>
        )}
        {b.item_id ? (
          <BotonAnularBaja
            baja={{ id: b.id, tipo: b.tipo, item_nombre: b.item_nombre, cantidad, unidad: b.unidad }}
          />
        ) : null}
      </div>
    </li>
  );
}
