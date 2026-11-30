import type { NextConfig } from "next";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // En desarrollo, permite abrir la app desde el celular en la red de casa (http://192.168.x.x:3000).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  experimental: {
    // Importar una copia manda todos los datos (sin fotos) en una Server Action: el límite por defecto es 1 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Las etiquetas leen fuentes del disco: que se incluyan en el build (Vercel).
  outputFileTracingIncludes: {
    "/api/etiqueta/[id]": ["./assets/fonts/**"],
    "/api/hoja/[id]": ["./app/fonts/**"],
  },
  async headers() {
    return [
      // El service worker se revisa siempre (si no, una versión vieja puede quedar pegada).
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
  async redirects() {
    // Direcciones típicas de otros proyectos en localhost:3000 que el navegador autocompleta.
    return [
      { source: "/dashboard", destination: "/", permanent: false },
      { source: "/inicio", destination: "/", permanent: false },
    ];
  },
  async rewrites() {
    // Las signed URLs de las fotos se sirven desde el mismo dominio de la app (ver lib/fotos.ts).
    // El token de la URL sigue siendo el que valida Supabase Storage.
    return SUPABASE_URL
      ? [{ source: "/storage/v1/object/sign/:path*", destination: `${SUPABASE_URL}/storage/v1/object/sign/:path*` }]
      : [];
  },
};

export default nextConfig;
