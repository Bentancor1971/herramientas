import type { Metadata, Viewport } from "next";
import { RegistrarSW } from "@/components/pwa";
import { scriptTema } from "@/components/tema";
import "./globals.css";
// La fuente Archivo (variable, con ejes de peso y ancho) se declara con @font-face en globals.css.

export const metadata: Metadata = {
  title: { default: "Taller · Inventario", template: "%s · Taller" },
  description: "Dónde está cada herramienta y cuánto material queda",
  applicationName: "Taller",
  appleWebApp: { capable: true, title: "Taller", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFC400",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: el script de tema agrega data-theme antes de que hidrate React.
    <html lang="es-UY" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body className="antialiased">
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}
