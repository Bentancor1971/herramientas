import type { Metadata } from "next";
import { DatosPanel } from "@/components/datos-panel";
import { MigasTodo } from "@/components/volver";
import { contadores } from "@/lib/datos";

export const metadata: Metadata = { title: "Copias y datos" };

export default async function DatosPage() {
  const n = await contadores();
  return (
    <>
      <MigasTodo />
      <h2 className="h-page mb-6">Copias y datos</h2>
      <DatosPanel actuales={{ ubicaciones: n.ubicaciones, items: n.items }} />
    </>
  );
}
