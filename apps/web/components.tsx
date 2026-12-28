import type { ReactNode } from "react";
import { channels, email, type Area, percent, labels, orderedMetrics } from "@miracalle/contracts/places.ts";
import { app, appStoreUrl, googlePlayUrl, preview, home, url, organization, type PageInfo } from "./site";
import { datasetEntity } from "./datasets";
import { citation, references } from "./references";
import Icon from "./icon";

export function Schema({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
export function Structured({
  page,
  parents = [],
  items = [],
}: {
  page: PageInfo;
  parents?: PageInfo[];
  items?: PageInfo[];
}) {
  const crumbs = [home, ...parents, page];
  const link = url(page.path);
  const citations = references(page).map(citation);
  const dataset = datasetEntity(page);
  return (
    <Schema
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": url("/#sitio"),
            url: url("/"),
            name: "Miracalle",
            inLanguage: "es-MX",
            publisher: { "@id": url("/#editor") },
          },
          {
            "@type": "Organization",
            "@id": url("/#editor"),
            url: url("/"),
            name: "Miracalle",
            logo: url("/apple-touch-icon.png"),
            sameAs: [organization],
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer support",
              email,
              availableLanguage: "es-MX",
              url: url("/ayuda"),
            },
          },
          {
            "@type": page.kind || "WebPage",
            "@id": link + "#pagina",
            url: link,
            name: page.title,
            description: page.description,
            ...(page.published
              ? {
                  headline: page.headline,
                  datePublished: page.published,
                  author: { "@id": url("/#editor") },
                  publisher: { "@id": url("/#editor") },
                }
              : {}),
            inLanguage: "es-MX",
            ...(citations.length ? { citation: citations } : {}),
            isPartOf: { "@id": url("/#sitio") },
            image: url(preview(page).path),
            ...(page.path === "/" ? {} : { breadcrumb: { "@id": link + "#ruta" } }),
            ...(dataset ? { mainEntity: dataset } : {}),
            ...(page === app ? { significantLink: [appStoreUrl, googlePlayUrl] } : {}),
            ...(items.length
              ? {
                  mainEntity: {
                    "@type": "ItemList",
                    itemListElement: items.map((item, i) => ({
                      "@type": "ListItem",
                      position: i + 1,
                      name: item.title,
                      url: url(item.path),
                    })),
                  },
                }
              : {}),
          },
          ...(page.path !== "/"
            ? [
                {
                  "@type": "BreadcrumbList",
                  "@id": link + "#ruta",
                  itemListElement: crumbs.map((item, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    name: i === 0 ? "Miracalle" : item.title,
                    item: url(item.path),
                  })),
                },
              ]
            : []),
        ],
      }}
    />
  );
}
export function Header({
  page,
  parents = [],
  tag,
  title,
  lead,
  items,
}: {
  page: PageInfo;
  parents?: PageInfo[];
  tag: string;
  title?: string;
  lead?: ReactNode;
  items?: PageInfo[];
}) {
  return (
    <>
      <Structured page={page} parents={parents} items={items} />
      <nav className="crumbs" aria-label="Ruta de navegación">
        <a href="/">Miracalle</a>
        {parents.map((parent) => (
          <span key={parent.path}>
            <Icon name="next" size={13} />
            <a href={parent.path}>{parent.title}</a>
          </span>
        ))}
        <span aria-current="page">
          <Icon name="next" size={13} />
          {tag}
        </span>
      </nav>
      <header className="intro">
        <h1>{title || page.title}</h1>
        {lead !== false && <p className="lead">{lead ?? page.description}</p>}
      </header>
    </>
  );
}
export function ReadMore({ page, label }: { page: PageInfo; label?: string }) {
  return (
    <a className="arrow" href={page.path}>
      {label || page.title}
      <Icon name="arrow" size={19} />
    </a>
  );
}
export function Official({ contact }: { contact: typeof channels.cdmx }) {
  return (
    <article className="official">
      <span className="eyebrow">{contact.name}</span>
      <h3>{contact.title}</h3>
      <p>{contact.text}</p>
      <a className="arrow" href={contact.url}>
        Consultar fuente oficial <Icon name="external" size={17} />
      </a>
      {(contact === channels.toluca || contact === channels.monterrey || contact.title.includes("H2O")) && (
        <small>
          Publicado el{" "}
          {contact === channels.toluca
            ? "12 de mayo de 2025"
            : contact === channels.monterrey
              ? "8 de octubre de 2026"
              : "6 de junio de 2026"}
        </small>
      )}
    </article>
  );
}
export function CityCard({ area, index }: { area: Area; index: number }) {
  const metric = orderedMetrics(area)[0];
  const color = ["peach", "mint", "lilac"][index % 3];
  return (
    <a className={"city-card " + color} href={area.path}>
      <div className="split">
        <span className="eyebrow">{area.state}</span>
        <span className="go">
          <Icon name="arrow" />
        </span>
      </div>
      <h3>{area.name}</h3>
      <div className="metric">
        <strong>{percent(metric.value)}</strong>
        <span>mencionó {labels[metric.index].toLowerCase()}</span>
      </div>
      <div className="bar">
        <span style={{ width: metric.value + "%" }} />
      </div>
    </a>
  );
}
