import { production, url, preview, app, updates, type PageInfo } from "./site";
import { visiblePublications } from "./releases";

export function xml(root: "sitemapindex" | "urlset", body: string) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${production ? body : ""}
</${root}>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
export function sitemap(pages: PageInfo[]) {
  return xml(
    "urlset",
    pages
      .filter((p) => !p.noindex)
      .map((p) => {
        const images = [preview(p).path];
        if (p.path === "/" || p.path === "/mapa") images.push("/previews/mapa.webp");
        if (p === app) images.push("/previews/calor.webp", "/previews/reportar.webp");
        const image = images.map((path) => `<image:image><image:loc>${url(path)}</image:loc></image:image>`).join("");
        const entry =
          p === updates ? visiblePublications[0] : visiblePublications.find((item) => item.page.path === p.path);
        const modified = entry?.updated ?? entry?.published;
        return `<url><loc>${url(p.path)}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ""}${image}</url>`;
      })
      .join("\n"),
  );
}
