import type { NextConfig } from "next";

// Cabeceras de la guía de PWA de Next.js.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Volver a una pantalla recién vista es inmediato. Vive en la memoria de la pestaña, y toda
    // server action que cambia algo debe llamar a revalidatePath para vaciarla.
    staleTimes: { dynamic: 30 },
  },
  // Lee sus letras desde su propia carpeta, así que no se puede empaquetar.
  serverExternalPackages: ["pdfkit"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
