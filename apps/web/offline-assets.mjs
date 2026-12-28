import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";

const states = (await readdir("out/entorno"))
  .filter((name) => name.endsWith(".html"))
  .sort()
  .map((name) => "/entorno/" + name.slice(0, -5));
if (states.length !== 32) throw Error("Faltan mapas de entidades");
const pages = [
  "/",
  "/app",
  "/servicios",
  ...states.map((state) => state.replace("/entorno/", "/servicios/")),
  "/entorno",
  ...states,
  "/mapa",
  "/mapa/mexico",
  "/mapa/cdmx/solicitudes",
  "/comparar",
  "/comparar/municipios",
  "/datos/locatel-cdmx",
  "/datos/ensu",
  "/mx/estado-de-mexico/chalco/alumbrado",
  "/guias",
  "/fuentes",
  "/privacidad",
  "/ayuda",
];
const resources = [
  "/manifest.webmanifest",
  "/miracalle.svg",
  "/favicon.png",
  "/apple-touch-icon.png",
  "/app-store-mx.svg",
  "/google-play-mx.png",
];
for (const dir of ["_next/static", "previews"]) {
  for (const file of (await readdir("out/" + dir, { recursive: true })).sort()) {
    if (/\.(css|js|woff2|png|webp|json)$/.test(file)) resources.push("/" + dir + "/" + file);
  }
}
const files = [];
let bytes = 0;
for (const path of [...pages, ...resources]) {
  const file = path === "/" ? "/index.html" : pages.includes(path) ? path + ".html" : path;
  const data = await readFile("out" + file);
  bytes += data.length;
  files.push({ path, integrity: "sha256-" + createHash("sha256").update(data).digest("base64") });
}
const version = createHash("sha256").update(JSON.stringify(files)).digest("hex").slice(0, 20);
await writeFile("out/mapas-offline.json", JSON.stringify({ version, bytes, files }));
// A wildcard also caches 404s during rollout. Cloudflare allows 100 rules per _headers file.
const headers = (await readFile("public/_headers", "utf8")).trimEnd();
const remaining = Math.max(0, 100 - headers.split("\n").filter((line) => line.startsWith("/")).length);
const immutable = resources.filter((path) => path.startsWith("/_next/static/")).slice(0, remaining);
await writeFile(
  "out/_headers",
  headers + "\n" + immutable.map((path) => path + "\n  Cache-Control: public, max-age=31536000, immutable\n").join(""),
);
console.log(pages.length, "páginas y", resources.length, "recursos para consulta sin conexión,", bytes, "bytes");
