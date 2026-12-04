import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BotonQR } from "@/components/boton-qr";
import { ListaItems } from "@/components/item-fila";
import { BotonNuevoItem } from "@/components/item-form";
import { GrillaUbicaciones } from "@/components/tarjeta-ubicacion";
import { BotonEditarUbicacion, BotonNuevaUbicacion } from "@/components/ubicacion-acciones";
import { itemsDe, todasLasUbicaciones } from "@/lib/datos";
import { firmarFotos } from "@/lib/fotos";
import { qrSvg, urlUbicacion } from "@/lib/qr";
import { hijas } from "@/lib/ubicaciones";

type Props = { params: Promise<{ id: string }> };

async function cargar(id: string) {
  if (!z.guid().safeParse(id).success) return null;
  const todas = await todasLasUbicaciones();
  return todas.find((u) => u.id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const u = await cargar((await params).id);
  return { title: u?.nombre ?? "No encontrado" };
}

export default async function UbicacionPage({ params }: Props) {
  const { id } = await params;
  const ubicacion = await cargar(id);
  if (!ubicacion) notFound();

  const url = urlUbicacion(id);
  const [todas, items, fotos, svg] = await Promise.all([
    todasLasUbicaciones(),
    itemsDe(id),
    firmarFotos([ubicacion.foto_path]),
    qrSvg(url),
  ]);
  const cantidadAdentro = todas.filter((u) => u.id !== id && u.ruta_ids.includes(id)).length;
  const foto = ubicacion.foto_path ? fotos.get(ubicacion.foto_path) : undefined;
  const adentro = hijas(todas, id);
  const ancestros = ubicacion.ruta_ids.slice(0, -1).map((aid, i) => ({ id: aid, nombre: ubicacion.ruta_nombres[i] }));

  return (
    <>
      <nav aria-label="Ruta" className="mb-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-mute">
        <Link href="/" className="inline-flex min-h-11 items-center px-0.5 text-mute underline">
          Todo
        </Link>
        {ancestros.map((a) => (
          <span key={a.id} className="contents">
            <span aria-hidden>›</span>
            <Link href={`/ubicacion/${a.id}`} className="inline-flex min-h-11 items-center px-0.5 text-mute underline">
              {a.nombre}
            </Link>
          </span>
        ))}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="h-page m-0">
          <span className="tape">{ubicacion.nombre}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <BotonQR ubicacion={ubicacion} url={url} svg={svg} cantidadAdentro={cantidadAdentro} />
          <BotonEditarUbicacion ubicacion={ubicacion} fotoUrl={foto?.thumb} />
          <BotonNuevaUbicacion padreId={ubicacion.id}>+ Adentro</BotonNuevaUbicacion>
          <BotonNuevoItem ubicacionId={ubicacion.id}>+ Ítem</BotonNuevoItem>
        </div>
      </div>

      {foto ? (
        <a href={foto.grande} target="_blank" rel="noreferrer" className="mt-4 block">
          <img
            src={foto.grande}
            alt={`Foto de ${ubicacion.nombre}`}
            className="block max-h-[260px] w-full rounded-xl object-cover"
          />
        </a>
      ) : null}

      {adentro.length ? <GrillaUbicaciones ubicaciones={adentro} titulo="Adentro hay" /> : null}

      {items.length ? (
        <ListaItems
          items={items}
          titulo={
            <>
              Ítems acá <span className="font-medium text-mute">{items.length}</span>
            </>
          }
        />
      ) : (
        <>
          <h3 className="mt-7 mb-2.5 flex items-baseline gap-2 text-[17px] font-bold">
            Ítems acá <span className="font-medium text-mute">0</span>
          </h3>
          <div className="empty flex flex-wrap items-center gap-x-2 gap-y-1">
            No hay ítems directamente en este lugar.
            <BotonNuevoItem ubicacionId={ubicacion.id} className="link">
              Agregar uno
            </BotonNuevoItem>
          </div>
        </>
      )}
    </>
  );
}
