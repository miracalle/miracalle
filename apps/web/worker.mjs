const servicePath =
  /^\/v1\/(?:estado|desafio|verificar|reportes|me\/reportes\/[a-f0-9-]{36}|public\/(?:mapa|casos(?:\/[a-z0-9-]{1,160}(?:\/(?:avisar|foto))?)?))$/;
const publicPath =
  /^\/(?:reportes(?:\/(?:[a-z0-9-]{1,160}|pagina\/\d{1,6}))?|sitemap-reportes(?:-\d{4}-\d\d-\d\d)?\.xml)$/;
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
};
const unavailable = () => Response.json({ error: "No disponible." }, { status: 503, headers });

async function reports(request, env, url) {
  const forward = new Headers();
  if (env.COMMUNITY === "zones") {
    forward.set("x-miracalle-mode", "zones");
    if (url.pathname.endsWith("/foto")) return new Response(null, { status: 404, headers });
    if (url.pathname !== "/v1/public/casos") url.search = "";
    else
      for (const key of [...url.searchParams.keys()])
        if (key !== "area" && key !== "pagina") url.searchParams.delete(key);
  }
  if (servicePath.test(url.pathname)) {
    if (url.pathname === "/v1/reportes" && request.method === "POST") {
      const grant = request.headers.get("x-miracalle-upload");
      if (grant) forward.set("x-miracalle-upload", grant);
    }
    for (const key of ["authorization", "content-type"]) {
      const value = request.headers.get(key);
      if (value) forward.set(key, value);
    }
  }
  try {
    const req = new Request("https://miracalle.mx" + url.pathname + url.search, {
      headers: forward,
      method: request.method,
      body: request.body,
      redirect: "manual",
      duplex: "half",
    });
    const response = await env.REPORTS.fetch(req);
    if (response.status >= 300 && response.status < 400) return unavailable();
    return response;
  } catch {
    return unavailable();
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.miracalle.mx" || (url.hostname === "miracalle.mx" && url.protocol === "http:")) {
      url.host = "miracalle.mx";
      url.protocol = "https:";
      return Response.redirect(url, 308);
    }
    if (url.pathname === "/v1/zona" && request.method === "GET") {
      const { country, latitude, longitude } = request.cf ?? {};
      const lat = Number(latitude),
        lon = Number(longitude);
      const covered = country === "MX" && lat >= 14.3 && lat <= 32.9 && lon >= -118.5 && lon <= -86.4;
      return Response.json(covered ? { latitude: +lat.toFixed(2), longitude: +lon.toFixed(2) } : {}, { headers });
    }
    if (
      (env.COMMUNITY === "enabled" || env.COMMUNITY === "zones") &&
      env.REPORTS &&
      (servicePath.test(url.pathname) || publicPath.test(url.pathname))
    ) {
      return reports(request, env, url);
    }
    if (url.pathname.startsWith("/v1/")) {
      if (request.method === "GET") {
        if (url.pathname === "/v1/estado") return Response.json({ accepting: false }, { headers });
        if (url.pathname === "/v1/public/casos" || url.pathname === "/v1/public/mapa")
          return Response.json({ items: [], more: false }, { headers });
      }
      return Response.json({ error: "No disponible." }, { status: request.method === "POST" ? 503 : 404, headers });
    }
    const asset = await env.ASSETS.fetch(request);
    if (!asset.headers.get("Content-Type")?.startsWith("text/html")) return asset;
    const response = new Response(asset.body, asset);
    // Prevent automatic analytics injection while retaining negotiated HTML compression.
    response.headers.set("Cache-Control", "public, max-age=0, must-revalidate, no-transform");
    response.headers.append("Vary", "Accept-Encoding");
    const accepted = (request.cf?.clientAcceptEncoding ?? request.headers.get("Accept-Encoding") ?? "")
      .toLowerCase()
      .split(",")
      .map((value) => value.trim());
    const coding = ["br", "gzip"].find((name) => accepted.includes(name));
    if (coding && !asset.headers.has("Content-Encoding") && !asset.headers.has("Content-Range") && response.body) {
      response.headers.delete("Content-Length");
      response.headers.set("Content-Encoding", coding);
    }
    return response;
  },
};
