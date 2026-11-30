import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import { z } from "zod";
import { leerFuente, qrPngDataUrl, slug, urlUbicacion } from "@/lib/qr";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Etiqueta de 600 × 200 dibujada al doble (1200 × 400) para que imprima nítida.
const ESC = 2;
const W = 600 * ESC;
const H = 200 * ESC;

/** Tamaño de letra para que el nombre entre en la cinta (Archivo condensada ≈ 0,47 em por letra). */
function tamanoNombre(nombre: string) {
  const ancho = 360 * ESC;
  return Math.max(20 * ESC, Math.min(36 * ESC, Math.floor(ancho / (0.47 * Math.max(nombre.length, 1)))));
}

/**
 * Etiqueta PNG de una ubicación: QR + nombre como cinta de rotuladora + ruta.
 * GET /api/etiqueta/[id]  (con ?ver=1 la muestra en vez de descargarla)
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.guid().safeParse(id).success) return NextResponse.json({ error: "Id inválido" }, { status: 400 });

  const supabase = await createClient();
  const { data: u } = await supabase
    .from("ubicaciones_con_ruta")
    .select("id, nombre, ruta_nombres")
    .eq("id", id)
    .maybeSingle();
  if (!u?.nombre) return NextResponse.json({ error: "Esa ubicación no existe" }, { status: 404 });

  const nombre = u.nombre;
  const padres = (u.ruta_nombres ?? []).slice(0, -1).join(" › ");
  const [qr, condensada, medium] = await Promise.all([
    qrPngDataUrl(urlUbicacion(id), 168 * ESC),
    leerFuente("Archivo-Condensada-ExtraBold.ttf"),
    leerFuente("Archivo-Medium.ttf"),
  ]);

  const ver = new URL(request.url).searchParams.has("ver");
  const archivo = `etiqueta-${slug(nombre)}.png`;

  return new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: "flex",
          background: "#ffffff",
          border: `${2 * ESC}px solid #b5b5b0`,
          padding: 16 * ESC,
          fontFamily: "Archivo",
        }}
      >
        {/* eslint-disable-next-line jsx-a11y/alt-text -- imagen dentro de un PNG generado */}
        <img src={qr} width={168 * ESC} height={168 * ESC} style={{ flexShrink: 0 }} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            marginLeft: 20 * ESC,
            paddingTop: 8 * ESC,
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex" }}>
            <div
              style={{
                display: "flex",
                background: "#16181b",
                color: "#ffffff",
                fontFamily: "Archivo Condensada",
                fontWeight: 800,
                fontSize: tamanoNombre(nombre),
                lineHeight: 1.15,
                padding: `${6 * ESC}px ${12 * ESC}px ${8 * ESC}px`,
                borderRadius: 6 * ESC,
                boxShadow: `inset 0 -${3 * ESC}px 0 rgba(0,0,0,.28)`,
                maxWidth: 372 * ESC,
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
            >
              {nombre}
            </div>
          </div>
          <div
            style={{
              display: "block",
              marginTop: 12 * ESC,
              fontSize: 18 * ESC,
              lineHeight: 1.3,
              color: "#444444",
              lineClamp: 2,
              maxHeight: 48 * ESC,
              overflow: "hidden",
            }}
          >
            {padres || "Espacio principal"}
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontSize: 15 * ESC, color: "#777777" }}>
            Escaneá para ver qué hay adentro
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Archivo Condensada", data: condensada, weight: 800, style: "normal" },
        { name: "Archivo", data: medium, weight: 500, style: "normal" },
      ],
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${ver ? "inline" : "attachment"}; filename="${archivo}"; filename*=UTF-8''${encodeURIComponent(archivo)}`,
      },
    },
  );
}
