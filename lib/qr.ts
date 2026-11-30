import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import QRCode from "qrcode";
import { appUrl } from "@/lib/env";

/** A dónde lleva el QR de una ubicación: ${APP_URL}/ubicacion/[id]. */
export const urlUbicacion = (id: string) => `${appUrl()}/ubicacion/${id}`;

/** QR como SVG (nítido a cualquier tamaño). Corrección M: aguanta etiquetas algo gastadas. */
export function qrSvg(texto: string) {
  return QRCode.toString(texto, { type: "svg", errorCorrectionLevel: "M", margin: 1, color: { dark: "#000000", light: "#ffffff" } });
}

/** QR como PNG en data URL (para la etiqueta que arma next/og). */
export function qrPngDataUrl(texto: string, ancho: number) {
  return QRCode.toDataURL(texto, { errorCorrectionLevel: "M", margin: 1, width: ancho });
}

/** "Caja tornillería" → "caja-tornilleria" (para nombres de archivo). */
export function slug(texto: string) {
  return (
    texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "ubicacion"
  );
}

/** Lee una fuente de assets/fonts (incluida en el build vía outputFileTracingIncludes). */
export function leerFuente(nombre: string) {
  return readFile(join(process.cwd(), "assets", "fonts", nombre));
}

/** Escapa texto para meterlo en HTML. */
export function esc(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
