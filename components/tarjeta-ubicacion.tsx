import Link from "next/link";
import { plural, type Ubicacion } from "@/lib/ubicaciones";

/** Tarjeta de una ubicación: su nombre como cinta y cuántas cosas tiene adentro. */
export function TarjetaUbicacion({ ubicacion: u }: { ubicacion: Ubicacion }) {
  return (
    <Link
      href={`/ubicacion/${u.id}`}
      className="grid min-h-[84px] content-start justify-items-start gap-2 rounded-xl border-[1.5px] border-line bg-surf p-3.5 text-sm text-ink no-underline hover:border-ink"
    >
      <span className="tape tape-sm">{u.nombre}</span>
      <span className="text-mute">
        {plural(u.items_total, "ítem", "ítems")}
        {u.sububicaciones ? ` · ${plural(u.sububicaciones, "lugar adentro", "lugares adentro")}` : ""}
      </span>
    </Link>
  );
}

export function GrillaUbicaciones({ ubicaciones }: { ubicaciones: Ubicacion[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
      {ubicaciones.map((u) => (
        <TarjetaUbicacion key={u.id} ubicacion={u} />
      ))}
    </div>
  );
}
