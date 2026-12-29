// Service worker de Manada: los avisos y la pantalla "Sin conexión".
// Lo único que guarda es esa pantalla, que no tiene datos de nadie. No guardes aquí páginas ni
// fotos: seguirían en el celular al cerrar sesión o al perder el acceso a una mascota.
// Cada aviso llega como JSON: { title, body, url, tag, marcar }. Ver src/features/avisos/README.md.

const HECHO = "hecho";
const ESPERA_MS = 15_000;

const SIN_CONEXION = "/sin-conexion.html";
/** Cambia el número al cambiar esa pantalla. */
const GUARDADO = "sin-conexion-1";

self.addEventListener("install", (evento) => {
  self.skipWaiting();
  evento.waitUntil(
    caches
      .open(GUARDADO)
      .then((cache) => cache.add(new Request(SIN_CONEXION, { cache: "reload" })))
      // Los avisos funcionan igual sin ella.
      .catch(() => {}),
  );
});

self.addEventListener("activate", (evento) => evento.waitUntil(activar()));

async function activar() {
  const nombres = await caches.keys();
  await Promise.all(nombres.filter((n) => n !== GUARDADO).map((n) => caches.delete(n)));
  // El pedido sale sin esperar a que este archivo arranque.
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
}

// Solo al abrir una pantalla completa; lo demás va directo a la red.
self.addEventListener("fetch", (evento) => {
  if (evento.request.mode === "navigate" && evento.request.method === "GET") {
    evento.respondWith(abrirPantalla(evento));
  }
});

async function abrirPantalla({ request, preloadResponse }) {
  try {
    return (await preloadResponse) ?? (await fetch(request));
  } catch {
    return (await caches.match(SIN_CONEXION)) ?? Response.error();
  }
}

self.addEventListener("push", (evento) => {
  let datos = {};
  try {
    datos = evento.data?.json() ?? {};
  } catch {
    // Un mensaje ilegible igual muestra un aviso: el navegador exige mostrar algo.
  }
  // iPhone y Safari no muestran botones en los avisos: ahí se toca el aviso y se marca en la app.
  const conBoton = Boolean(datos.marcar) && self.Notification?.maxActions > 0;
  let cuerpo = datos.body || "Tienes un cuidado pendiente.";
  if (datos.marcar && !conBoton) cuerpo += "\nToca para marcarlo.";
  evento.waitUntil(
    mostrar(datos.title || "Manada", {
      body: cuerpo,
      tag: datos.tag,
      data: { url: datos.url || "/hoy", marcar: datos.marcar },
      ...(conBoton && { actions: [{ action: HECHO, title: "Ya lo hice" }] }),
    }),
  );
});

function mostrar(titulo, opciones) {
  return self.registration.showNotification(titulo, { icon: "/icons/icon-192.png", ...opciones });
}

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const { url, marcar: cuidado } = evento.notification.data ?? {};
  evento.waitUntil(
    evento.action === HECHO && cuidado ? marcar(evento.notification, cuidado) : abrir(url),
  );
});

/** Marca sin abrir la app, con la sesión de este navegador, y cuenta cómo quedó. */
async function marcar({ title, tag, data }, id) {
  let mensaje = "No pudimos marcarlo. Toca aquí para hacerlo en Manada.";
  try {
    const respuesta = await fetch("/api/cuidados/marcar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    mensaje = (await respuesta.json()).mensaje || mensaje;
  } catch {
    // Sin conexión o una respuesta ilegible: queda el mensaje de arriba.
  }
  await mostrar(title, { body: mensaje, tag, silent: true, data: { url: data.url } });
}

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
