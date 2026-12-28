import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { bounds, center, colors, labelsFor, overlaps } from "@miracalle/contracts/streets.ts";

await mkdir("public/previews", { recursive: true });
await cp("../../packages/contracts/cartography", "public/previews/map", { recursive: true });
const atlas = JSON.parse(await readFile("public/previews/map/requests.json", "utf8"));
const roads = JSON.parse(await readFile("public/previews/map/inegi.json", "utf8"));
const land = JSON.parse(await readFile("public/previews/map/openstreetmap.json", "utf8"));
const frame = { width: 1140, height: 820 };
const visible = bounds(center, frame);
const tiles = roads.tiles.filter(([box]) => overlaps(box, visible));
const coverage = bounds(center, { width: 1700, height: 1250 });
const first = roads.tiles.filter(([box]) => overlaps(box, coverage));
const remaining = roads.tiles.filter(([box]) => !overlaps(box, coverage));
await writeFile("public/previews/map/inegi.json", JSON.stringify({ ...roads, tiles: first, coverage }));
await writeFile("public/previews/map/vialidades.json", JSON.stringify(remaining));
const xml = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const lineSets = [
  [3, colors.street, 1.3],
  [4, colors.edge, 3.2],
  [5, colors.edge, 5],
  [4, colors.main, 2.45],
  [5, colors.main, 3.7],
];
const streets = lineSets
  .map(
    ([n, color, width]) =>
      `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-width="${width}">${tiles
        .map((tile) => (tile[n] ? `<path transform="translate(${tile[1]},${tile[2]})" d="${tile[n]}"/>` : ""))
        .join("")}</g>`,
  )
  .join("");
const labels = labelsFor({ roads, land }, center, frame)
  .map(
    ({
      x,
      y,
      title,
      angle,
      type,
      size,
    }) => `<g transform="translate(${x},${y}) rotate(${angle})" font-size="${size}" font-weight="${type === "place" ? 700 : 500}">
  <text y="${size * 0.35}" stroke="#fff" stroke-width="3.5" stroke-linejoin="round">${xml(title)}</text>
  <text y="${size * 0.35}" fill="${type === "place" ? colors.label : colors.sub}">${xml(title)}</text></g>`,
  )
  .join("");
const [x, y, w, h] = atlas.frames.all;
const heat = await readFile("public/previews/map/all.png", "base64");
const mapSvg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1710" height="1230" viewBox="0 0 1140 820">
  <rect width="1140" height="820" fill="${colors.ground}"/>
  <g transform="translate(570 410) scale(${center.scale}) translate(${-center.x} ${-center.y})">
    <path d="${land.parks.join("")}" fill="${colors.parks}" fill-rule="evenodd"/>
    <path d="${land.water.join("")}" fill="${colors.water}" fill-rule="evenodd"/>
    ${streets}
    <image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="data:image/png;base64,${heat}" preserveAspectRatio="none"/>
  </g><g font-family="sans-serif" text-anchor="middle">${labels}</g>
</svg>`;
const map = sharp(Buffer.from(mapSvg));
await map.clone().resize(514, 820, { fit: "cover" }).webp({ quality: 72 }).toFile("public/previews/mapa-celular.webp");
await map.clone().resize(1140).webp({ quality: 73 }).toFile("public/previews/mapa.webp");
await map.clone().resize(720, 760).jpeg({ quality: 90 }).toFile("public/previews/mapa-social.jpg");

const cover = sharp("public/calle.webp");
await Promise.all(
  [480, 800, 1280, 1672].map((width) =>
    cover
      .clone()
      .resize({ width, withoutEnlargement: true })
      .avif({ quality: 55, effort: 5 })
      .toFile(`public/previews/calle-${width}.avif`),
  ),
);
await cover
  .clone()
  .resize(1200, 630, { fit: "cover" })
  .jpeg({ quality: 87, mozjpeg: true })
  .toFile("public/previews/calle.jpg");
for (const size of [192, 512]) {
  await sharp("../mobile/assets/icon.png").resize(size).png().toFile(`public/previews/icon-${size}.png`);
}
await sharp("../mobile/assets/adaptive.png")
  .resize(512)
  .flatten({ background: "#183dc7" })
  .png()
  .toFile("public/previews/maskable-512.png");
for (const screen of ["calor", "reportar"]) {
  await cp("screens/" + screen + ".webp", "public/previews/" + screen + ".webp");
}
