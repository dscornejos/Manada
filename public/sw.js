// Service worker de Manada: solo avisos. No guarda nada para usar sin conexión.
// Cada aviso llega como JSON: { title, body, url, tag }. Ver src/features/avisos/README.md.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", (evento) => {
  let datos = {};
  try {
    datos = evento.data?.json() ?? {};
  } catch {
    // Un mensaje ilegible igual muestra un aviso: el navegador exige mostrar algo.
  }
  evento.waitUntil(
    self.registration.showNotification(datos.title || "Manada", {
      body: datos.body || "Tienes un cuidado pendiente.",
      icon: "/icons/icon-192.png",
      tag: datos.tag,
      data: { url: datos.url || "/hoy" },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  evento.waitUntil(abrir(evento.notification.data?.url));
});

async function abrir(ruta) {
  let destino = new URL("/hoy", self.location.origin);
  try {
    const pedido = new URL(ruta, self.location.origin);
    if (pedido.origin === self.location.origin) destino = pedido;
  } catch {
    // Ruta rota: se abre Hoy.
  }

  const [abierta] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (abierta) {
    try {
      const lista = abierta.url === destino.href ? abierta : await abierta.navigate(destino.href);
      if (lista) return lista.focus();
    } catch {
      // Una ventana que este service worker no controla no se puede navegar.
    }
  }
  return self.clients.openWindow(destino.href);
}
