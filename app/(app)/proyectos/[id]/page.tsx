import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AccionesProyecto, MaterialesProyecto } from "@/components/proyectos";
import { formatoFecha } from "@/lib/bajas";
import { materialesActivos, proyectoConMateriales } from "@/lib/datos";

type Props = { params: Promise<{ id: string }> };

async function cargar(id: string) {
  if (!z.guid().safeParse(id).success) return null;
  return proyectoConMateriales(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await cargar((await params).id);
  return { title: r?.proyecto.nombre ?? "No encontrado" };
}

export default async function ProyectoPage({ params }: Props) {
  const { id } = await params;
  const datos = await cargar(id);
  if (!datos) notFound();
  const { proyecto, materiales } = datos;
  const abierto = proyecto.estado === "abierto";
  const disponibles = abierto ? await materialesActivos() : [];

  return (
    <>
      <nav aria-label="Ruta" className="mb-2.5 flex flex-wrap items-center gap-x-1.5 text-sm text-mute">
        <Link href="/" className="inline-flex min-h-11 items-center px-0.5 text-mute underline">
          Todo
        </Link>
        <span aria-hidden>›</span>
        <Link href="/proyectos" className="inline-flex min-h-11 items-center px-0.5 text-mute underline">
          Proyectos
        </Link>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="grid gap-1.5">
          <h2 className="h-page m-0">{proyecto.nombre}</h2>
          <p className="m-0 text-sm">
            {abierto ? (
              <span className="rounded-full bg-y px-2.5 py-1 font-bold text-graphite">Abierto</span>
            ) : (
              <span className="rounded-full bg-ink px-2.5 py-1 font-bold text-bg">
                Finalizado el {formatoFecha(proyecto.finalizado_en!)}
              </span>
            )}
          </p>
        </div>
        <AccionesProyecto proyecto={proyecto} materiales={materiales} />
      </div>

      {proyecto.notas ? <p className="mt-3 max-w-prose whitespace-pre-line">{proyecto.notas}</p> : null}

      <MaterialesProyecto proyecto={proyecto} materiales={materiales} disponibles={disponibles} />

      {!abierto ? (
        <p className="mt-4 text-sm text-mute">
          Lo descontado está en el{" "}
          <Link href="/bajas?motivo=consumido" className="font-semibold text-ink underline">
            historial de bajas
          </Link>
          . Para cambiar algo, reabrí el proyecto: lo descontado vuelve al inventario.
        </p>
      ) : null}
    </>
  );
}
