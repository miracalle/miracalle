self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function offline(request, path) {
  const keys = (await caches.keys()).filter((name) => /^miracalle-mapas-[a-f0-9]{20}$/.test(name));
  for (const cacheName of keys.reverse()) {
    const match = await caches.match(path, { cacheName, ignoreVary: true });
    if (match) return match;
  }
  if (request.mode !== "navigate" || !keys.length) return Response.error();
  return new Response(
    `<!doctype html><html lang="es-MX"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión | Miracalle</title>
  <style>body{background:#fff;color:#141d42;font:18px/1.5 system-ui;margin:12vh auto;padding:0 25px;max-width:530px}a{display:block;color:#183dc7;padding:12px 0}</style>
  <main><b>Miracalle</b><h1>Sin conexión</h1><p>Esta página necesita internet. Puedes volver a tu copia de los mapas.</p>
  <a href="/mapa/cdmx/solicitudes">Mapa de CDMX por zona</a><a href="/mapa/mexico">Ver todo México</a>
  <a href="/entorno">Entorno por municipio</a><a href="/servicios">Alumbrado y agua de 2024</a><a href="/comparar">Comparar zonas</a><a href="/app">Administrar mapas</a></main></html>`,
    {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    },
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const { origin, pathname, search } = new URL(request.url);
  if (
    origin !== location.origin ||
    request.method !== "GET" ||
    request.headers.has("Authorization") ||
    search ||
    /^\/(v1|reportes|descargas)(\/|$)/.test(pathname)
  )
    return;
  if (
    request.mode !== "navigate" &&
    !pathname.startsWith("/previews/map/") &&
    !["style", "font", "image", "script", "manifest"].includes(request.destination)
  )
    return;
  event.respondWith(fetch(request).catch(() => offline(request, pathname)));
});
