import { placeFor, email } from "@miracalle/contracts/places.ts";
import { categories, type CaseDetail } from "@miracalle/contracts/reports.ts";
import type { Store } from "./store.ts";

const origin = "https://miracalle.mx";
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const iso = (time: number) => new Date(time * 1000).toISOString();
const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "America/Mexico_City" });
const headers = {
  "Cache-Control": "private, no-store, no-transform",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};
const style = `
*{box-sizing:border-box}body{margin:0;background:#fff;color:#141d42;font:1.07rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere}
a{color:#163bb9;text-underline-offset:.2em}a:focus-visible{outline:3px solid #a53521;outline-offset:4px}
header,footer,nav{display:flex;align-items:center;flex-wrap:wrap;gap:.9rem}
header,footer{padding:1rem 0;border-bottom:1px solid #e1e6ef}header a:first-child{font-weight:900;text-decoration:none;font-size:1.35rem;margin-right:auto}
footer{border-top:1px solid #e1e6ef;border-bottom:none;margin-top:2.5rem;padding-bottom:3rem;font-size:.94rem}
.wrap{width:min(91%,760px);margin:auto}main{padding-top:2rem}h1,h2{line-height:1.14;letter-spacing:-.035em;text-wrap:balance}h1{font-size:clamp(2rem,5vw,3.15rem);margin:.75rem 0 1.4rem}
h2{font-size:1.4rem}article,aside{padding:clamp(1rem,4vw,1.75rem);margin:1rem 0;border-radius:20px;background:#f4f6f9}
header+main article>:first-child{margin-top:0}article>:last-child,aside>:last-child{margin-bottom:0}aside{background:#e6eaff;border:0}
small,figcaption,.meta{color:#505978;font-size:.95rem}.tag{color:#173cb7;font-size:.81rem;text-transform:uppercase;font-weight:800;letter-spacing:.08em}
figure{margin:1rem 0}img{display:block;max-width:100%;height:auto;max-height:80vh;border-radius:14px;margin:.8rem auto}
nav{justify-content:space-between;margin-top:1.5rem}nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:bold}
`;

type Page = {
  path: string;
  title: string;
  description: string;
  body: string;
  robots?: CaseDetail["robots"];
  status?: number;
};
function html({ path, title, description, body, robots = "noindex,follow", status = 200 }: Page) {
  const meta = robots + ",max-image-preview:none";
  const canonical = origin + path;
  const heading = esc(title);
  const data = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebPage",
    url: canonical,
    name: title,
    description,
    inLanguage: "es-MX",
    isPartOf: { "@type": "WebSite", name: "Miracalle", url: origin + "/" },
  }).replaceAll("<", "\\u003c");
  return new Response(
    `<!doctype html><html lang="es-MX"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heading} | Miracalle</title><meta name="description" content="${esc(description)}">
<meta name="robots" content="${meta}">${
      status === 200
        ? `<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website"><meta property="og:url" content="${esc(canonical)}"><meta property="og:locale" content="es_MX">
<meta property="og:title" content="${heading}"><meta property="og:description" content="${esc(description)}">
<script type="application/ld+json">${data}</script>`
        : ""
    }
<style>${style}</style></head><body><div class="wrap">
<header><a href="/">Miracalle</a><a href="/reportes">Reportes</a><a href="/mx">Ciudades</a><a href="/ayuda">Ayuda</a></header>
<main>${body}</main>
<footer><span>Proyecto independiente</span><a href="/fuentes">Fuentes</a><a href="/privacidad">Privacidad</a><a href="/terminos">Términos</a></footer>
</div></body></html>`,
    {
      status,
      headers: {
        ...headers,
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": meta,
        "Content-Security-Policy":
          "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      },
    },
  );
}
const gone = () =>
  html({
    path: "",
    title: "Reporte no disponible",
    description: "No hay un reporte público en esta dirección.",
    status: 404,
    body: '<h1>Reporte no disponible</h1><p>Esta dirección no contiene un reporte público.</p><a href="/reportes">Ver reportes vecinales</a>',
  });

function detail(row: CaseDetail, zones: boolean, point?: Record<string, unknown>) {
  const area = placeFor(row.area)!;
  const photo = "/v1/public/casos/" + row.path.slice("/reportes/".length) + "/foto";
  const posted = iso(row.published_at);
  const label = esc(categories[row.topic]) + " en " + esc(area.name);
  const help = "mailto:" + email + "?subject=" + encodeURIComponent("Revisión de " + origin + row.path);
  return html({
    path: row.path,
    title: row.title,
    description: row.summary,
    robots: row.robots,
    body: `
    <div class="tag">Reporte vecinal · ${esc(area.state)}</div>
    <h1>${esc(row.title)}</h1>
    <article>
      <p>${esc(row.summary)}</p>
      ${zones ? (point ? `<a href="/#zona-${Number(point.x)}-${Number(point.y)}">Ver zona en el mapa · 250 m</a>` : "<p>Sin punto en el mapa.</p>") : ""}
      ${row.hasPhoto ? `<figure><img src="${esc(photo)}" alt="Foto aportada para el reporte de ${label}"><figcaption>Imagen del reporte vecinal.</figcaption></figure>` : ""}
      <p class="meta">Observación del <time datetime="${esc(row.observed)}">${esc(row.observed)}</time><br>
      Publicado el <time datetime="${posted}">${date.format(row.published_at * 1000)}</time></p>
    </article>
    <aside><strong>Fuente · Aporte vecinal</strong>
      <p>Miracalle revisó el contenido de forma automática antes de publicarlo. El estado actual de la calle sigue sin verificar. Este reporte no abre un folio oficial.</p>
      <p><a href="/#avisar-${esc(row.path.slice(10))}">${zones ? "Avisar u ocultar" : "Avisar o bloquear al autor"}</a> · <a href="${help}">Solicitar retiro</a></p>
    </aside>
    <nav><a href="${esc(area.path)}">Servicios en ${esc(area.name)}</a><a href="/reportes">Otros reportes</a></nav>`,
  });
}

const pagePath = (n: number) => (n > 1 ? "/reportes/pagina/" + n : "/reportes");
function directory(store: Store, n: number, zones: boolean) {
  const rows = zones ? store.list("", n) : store.directory(n);
  if (n > 1 && !rows.length) return gone();
  const title = "Reportes vecinales en México" + (n > 1 ? " · Página " + n : "");
  const description = "Observaciones de la comunidad sobre las calles y los servicios públicos de México.";
  return html({
    path: pagePath(n),
    title,
    description,
    body: `
    <div class="tag">Miracalle · Comunidad</div><h1>${title}</h1>
    <p>${description} La revisión automática no verifica los hechos ni envía reportes a una autoridad.</p>
    ${zones ? '<p><a href="/#reportar">Reportar en mi zona</a></p>' : ""}
    ${
      rows.length
        ? rows
            .slice(0, 20)
            .map(
              (r) => `<article>
      <div class="tag">${esc(r.public_place)}</div><h2><a href="${esc(r.path)}">${esc(r.title)}</a></h2>
      <p>${esc(r.summary)}</p><time class="meta" datetime="${iso(r.published_at)}">${date.format(r.published_at * 1000)}</time></article>`,
            )
            .join("")
        : "<p>Aún no hay reportes para este listado.</p>"
    }
    <nav>${n > 1 ? `<a rel="prev" href="${pagePath(n - 1)}">Más recientes</a>` : ""}
    ${rows.length > 20 ? `<a rel="next" href="${pagePath(n + 1)}">Anteriores</a>` : ""}</nav>`,
  });
}

function xml(tag: "sitemapindex" | "urlset", content: string) {
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${content}</${tag}>`,
    { headers: { ...headers, "Content-Type": "application/xml; charset=utf-8", "X-Robots-Tag": "noindex" } },
  );
}

export function pages(path: string, store: Store, zones = false): Response {
  if (path === "/reportes") return directory(store, 1, zones);
  const cursor = path.match(/^\/reportes\/pagina\/([1-9][0-9]{0,5})$/);
  if (cursor && Number(cursor[1]) > 1) return directory(store, Number(cursor[1]), zones);
  if (/^\/reportes\/[a-z0-9-]{1,160}$/.test(path)) {
    const row = store.one(path);
    return row ? detail(row, zones, zones ? store.location(path) : undefined) : gone();
  }
  if (path === "/sitemap-reportes.xml") {
    return xml(
      "sitemapindex",
      store
        .sitemapDays()
        .map((day) => `<sitemap><loc>${origin}/sitemap-reportes-${day}.xml</loc></sitemap>`)
        .join("\n"),
    );
  }
  const date = path.match(/^\/sitemap-reportes-(\d{4}-\d\d-\d\d)\.xml$/)?.[1];
  if (date && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date)) {
    const rows = store.sitemap(date);
    return rows.length
      ? xml(
          "urlset",
          rows
            .map((row) => `<url><loc>${origin}${esc(row.path)}</loc><lastmod>${iso(row.updated_at)}</lastmod></url>`)
            .join("\n"),
        )
      : gone();
  }
  return gone();
}
