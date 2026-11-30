import type { MetadataRoute } from "next";

/** Manifest de la PWA (se sirve en /manifest.webmanifest). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Taller · Inventario",
    short_name: "Taller",
    description: "Dónde está cada herramienta y cuánto material queda",
    lang: "es-UY",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#FFC400",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Para reponer", url: "/reponer", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Prestados", url: "/prestados", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
