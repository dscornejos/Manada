import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Manada",
    short_name: "Manada",
    description: "El cuidado de tu mascota, compartido en familia.",
    lang: "es-PE",
    start_url: "/hoy",
    scope: "/",
    display: "standalone",
    background_color: "#edf2f1",
    theme_color: "#edf2f1",
    categories: ["lifestyle", "health"],
    // Al mantener presionado el ícono de la app.
    shortcuts: [
      { name: "Nuevo cuidado", url: "/cuidados/nuevo" },
      { name: "Anotar gasto", url: "/gastos/nuevo" },
    ],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
