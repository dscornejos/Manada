import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Manada", template: "%s | Manada" },
  description: "El cuidado de tu mascota, compartido en familia.",
  applicationName: "Manada",
  appleWebApp: { capable: true, title: "Manada", statusBarStyle: "default" },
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
