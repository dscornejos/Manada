import type { Metadata, Viewport } from "next";
import "./globals.css";

// Las vistas previas al compartir necesitan una dirección completa. Sin APP_URL, Next usa la de Vercel.
const sitio = process.env.APP_URL;

export const metadata: Metadata = {
  metadataBase: sitio && URL.canParse(sitio) ? new URL(sitio) : undefined,
  title: { default: "Manada", template: "%s | Manada" },
  description: "El cuidado de tu mascota, compartido en familia.",
  applicationName: "Manada",
  appleWebApp: { capable: true, title: "Manada", statusBarStyle: "default" },
  // El título, la descripción y la imagen (opengraph-image.png) los completa Next en cada página.
  openGraph: { siteName: "Manada", locale: "es_PE", type: "website" },
  twitter: { card: "summary_large_image" },
  // Android: la letra sigue el tamaño elegido en el celular. En iPhone lo hace globals.css.
  other: { "text-scale": "scale" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#edf2f1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PE">
      <body className="antialiased">{children}</body>
    </html>
  );
}
