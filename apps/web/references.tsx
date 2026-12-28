import refs from "@miracalle/contracts/references.json";
import { areas } from "@miracalle/contracts/places.ts";
import {
  home,
  app,
  services,
  environment,
  compareTowns,
  catalog,
  series,
  chalco,
  serviceGrid,
  suac,
  mx,
  heat,
  national,
  compare,
  guides,
  guidePages,
  toluca,
  archive,
  rain,
  methods,
  type PageInfo,
} from "./site";

type Source = {
  publisher: string;
  title: string;
  url: string;
  edition?: string;
  published?: string;
  created?: string;
  updated?: string;
  author?: string;
};
const date = (iso: string) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("es-MX", { dateStyle: "long", timeZone: "UTC" });
export const laterLocatel = [refs.locatel23, refs.locatel24];
const survey = [refs.survey, refs.tables];
const waves = [...survey, refs.jun26, refs.mar26, refs.dec25, refs.sep25];
export function references(page: PageInfo): Source[] {
  if (page === methods) return Object.values(refs);
  if (page === app) return [refs.safari, refs.chrome];
  if (page === services || page.path.startsWith(services.path + "/"))
    return [
      refs.government,
      refs.governmentResults,
      refs.governmentRelease,
      refs.lightingTable,
      refs.requestsTable,
      refs.lightingFile,
      refs.requestsFile,
      refs.lightingScope,
      refs.requestsScope,
      refs.municipalFrame,
      refs.municipalShapes,
    ];
  if (page === compareTowns || page === environment || page.path.startsWith(environment.path + "/"))
    return [
      refs.environment,
      refs.urbanFile,
      refs.urbanMethods,
      refs.urbanDictionary,
      refs.townDirectory,
      refs.censusBounds,
      refs.boundariesFile,
    ];
  if (page === home || page === catalog)
    return [
      refs.government,
      refs.governmentResults,
      refs.environment,
      refs.censusBounds,
      ...waves,
      refs.geo,
      refs.archive,
    ];
  if (page === heat) return [...waves, refs.geo, refs.archive];
  if (page === compare) return [...survey, refs.archive];
  if (page === national) return [...waves, refs.geo];
  if (page === series) return waves;
  if (page === mx) return survey;
  if (page === chalco) return [refs.chalcoLights, refs.chalcoRoads, refs.geo];
  if (page === archive) return [refs.archive, refs.geo, ...laterLocatel];
  if (page === serviceGrid) return [refs.archive, refs.geo];
  if (page === toluca) return [refs.works, refs.toluca, ...survey];
  if (page === rain) return [refs.civix, refs.weather, refs.monterrey];
  if (page === suac) return [refs.suac, refs.cdmx, refs.water];
  if (page === guides) return [refs.suac, refs.toluca, refs.guadalajara, refs.monterrey, refs.water];
  if (page === guidePages[0])
    return [refs.cdmx, refs.suac, refs.toluca, refs.dgop, refs.guadalajara, refs.monterrey, ...survey];
  if (page === guidePages[1]) return [refs.water, refs.suac, refs.archive];
  if (page === guidePages[2]) return [refs.suac, refs.toluca, refs.guadalajara, refs.archive];
  const city = areas.find((a) => a.path === page.path);
  if (city?.district) return [refs.environment, ...waves, refs.archive, refs.suac];
  if (city)
    return [
      refs.environment,
      ...waves,
      ...[refs.toluca, refs.guadalajara, refs.monterrey].filter((r) => r === refs[city.id as keyof typeof refs]),
    ];
  return [];
}
export function citation(s: Source) {
  return {
    "@type": "CreativeWork",
    name: s.title,
    url: s.url,
    publisher: { "@type": "Organization", name: s.publisher },
    ...(s.published ? { datePublished: s.published } : {}),
    ...(s.created ? { dateCreated: s.created } : {}),
    ...(s.updated ? { dateModified: s.updated } : {}),
    ...(s.author ? { author: { "@type": "Person", name: s.author } } : {}),
  };
}
export function Sources({ page }: { page: PageInfo }) {
  const sources = references(page);
  if (!sources.length) return null;
  return (
    <details className="references" open={page === methods}>
      <summary>Fuentes originales ({sources.length})</summary>
      <ul>
        {sources.map((s) => (
          <li key={s.url}>
            <b>{s.publisher}</b> · <a href={s.url}>{s.title}</a>
            <small>
              {s.published
                ? "Publicación del " + date(s.published)
                : s.created
                  ? "Ficha creada el " + date(s.created)
                  : s.updated
                    ? "Actualización del " + date(s.updated)
                    : "Sin fecha de publicación confirmada"}
              {s.edition && " · " + s.edition}
            </small>
          </li>
        ))}
      </ul>
      <p className="note">
        Consulta de Miracalle el 14 de diciembre de 2026. Las fechas de cada fuente pertenecen al editor original.{" "}
        <a href="/fuentes">Metodología y transformaciones</a>.
      </p>
    </details>
  );
}
