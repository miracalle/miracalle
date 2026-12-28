import { xml } from "@/sitemaps";
import { url } from "@/site";
export const dynamic = "force-static";
export function GET() {
  return xml(
    "sitemapindex",
    ["/sitemap-paginas.xml", "/sitemap-ciudades.xml"]
      .map((file) => `<sitemap><loc>${url(file)}</loc></sitemap>`)
      .join("\n"),
  );
}
