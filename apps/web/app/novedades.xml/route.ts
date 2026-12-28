import { credit, visiblePublications } from "@/releases";
import { feed, url, updates } from "@/site";

export const dynamic = "force-static";
const encode = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export function GET() {
  const first = visiblePublications[0];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="es-MX">
  <id>${url(feed)}</id>
  <title>Miracalle · Novedades</title>
  <subtitle>${encode(updates.description)}</subtitle>
  <author><name>Miracalle</name><uri>${url("/")}</uri></author>
  <link rel="self" href="${url(feed)}" type="application/atom+xml"/>
  <link rel="alternate" href="${url(updates.path)}" type="text/html"/>
  <icon>${url("/favicon.png")}</icon>
  <updated>${first.updated ?? first.published}</updated>
  ${visiblePublications
    .map(
      (item) => `<entry>
    <id>${url(item.page.path)}</id>
    <title>${encode(item.title)}</title>
    <link rel="alternate" href="${url(item.page.path)}" type="text/html"/>
    <published>${item.published}</published>
    <updated>${item.updated ?? item.published}</updated>
    <summary>${encode(item.summary)}</summary>
    ${item.sources
      .map(credit)
      .map((ref) => `<link rel="related" href="${encode(ref.url)}" title="${encode(ref.text)}"/>`)
      .join("\n    ")}
  </entry>`,
    )
    .join("\n  ")}
</feed>`;
  return new Response(xml, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
}
