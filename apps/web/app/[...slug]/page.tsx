import { MapExplorer } from "@/map-credits";
import { notFound } from "next/navigation";
import { areas } from "@miracalle/contracts/places.ts";
import {
  app,
  catalog,
  environment,
  series,
  archive,
  compare,
  heat,
  serviceGrid,
  suac,
  methods,
  mx,
  rain,
  reports,
  toluca,
  guides,
  general,
  cities,
  guidePages,
  metadata,
} from "@/site";
import { Updates } from "@/updates";
import { updates } from "@/site";
import { SurveySeries } from "@/series";
import { DataLibrary, Downloads } from "@/downloads";
import { Header, ReadMore, Structured } from "@/components";
import { Compare } from "@/compare";
import { Directory, Profile } from "@/places";
import { Guides, Guide, Info, Methods, SuacGuide } from "@/guides";
import { Locatel, Toluca, Monterrey } from "@/data";
import { CountryMap } from "@/national";
import { Sources } from "@/references";
import { Chalco } from "@/works";
import { Newsroom, Watch } from "@/watch";
import { ContractDirectory, TownContracts } from "@/contracts";
import { detailed } from "@/towns";
import { Report } from "@/story";
import { national, chalco, newsroom, watch, metepec, reportage, contracts, townPages, type PageInfo } from "@/site";
import { MapPanel } from "@/map";

export const dynamicParams = false;
const pages = [...general.slice(1).filter((p) => p !== serviceGrid && p !== app), reports, ...cities];
type Props = { params: Promise<{ slug: string[] }> };
export const generateStaticParams = () => pages.map((p) => ({ slug: p.path.slice(1).split("/") }));
async function lookup({ params }: Props) {
  const path = "/" + (await params).slug.join("/");
  return pages.find((p) => p.path === path) ?? notFound();
}
export async function generateMetadata(props: Props) {
  return metadata(await lookup(props));
}

export default async function Page(props: Props) {
  const page = await lookup(props);
  return (
    <>
      <Content page={page} />
      <Downloads page={page} />
      <Sources page={page} />
    </>
  );
}
function Content({ page }: { page: PageInfo }) {
  const area = areas.find((a) => a.path === page.path);
  if (area) return <Profile area={area} />;
  if (page === updates) return <Updates />;
  if (page === series) return <SurveySeries />;
  if (page === catalog) return <DataLibrary />;
  if (page === mx) return <Directory />;
  if (page === chalco) return <Chalco />;
  if (page === national)
    return (
      <>
        <Header page={national} tag="México · ENSU 2025–2026" />
        <div className="links">
          <ReadMore page={environment} label="Mapa del Censo 2020 por municipio" />
          <ReadMore page={heat} label="Ver las 16 alcaldías de CDMX" />
          <ReadMore page={chalco} label="Alumbrado en Chalco" />
        </div>
        <CountryMap />
        <div className="links">
          <ReadMore page={series} />
          <ReadMore page={compare} />
        </div>
      </>
    );
  if (page === heat)
    return (
      <>
        <Structured page={heat} />
        <MapExplorer title="Solicitudes en CDMX" />
        <details className="map-credits">
          <summary>Encuesta del INEGI por alcaldía</summary>
          <div className="links">
            <ReadMore page={national} label="Ver todo México" />
            <ReadMore page={serviceGrid} label="Archivo de Locatel" />
            <a href="/entorno/ciudad-de-mexico">Banquetas y rampas por alcaldía</a>
          </div>
          <MapPanel full />
          <div className="stack">
            <ReadMore page={archive} />
            <ReadMore page={compare} />
            <ReadMore page={methods} />
          </div>
        </details>
      </>
    );
  if (page === compare)
    return (
      <>
        <Header page={compare} tag="Antes de mudarte" />
        <Compare />
      </>
    );
  if (page === guides) return <Guides />;
  if (page === suac) return <SuacGuide />;
  if (page === methods) return <Methods />;
  if (guidePages.includes(page)) return <Guide page={page} />;
  if (page === archive) return <Locatel />;
  if (page === toluca) return <Toluca />;
  if (page === newsroom) return <Newsroom />;
  if (page === watch) return <Watch desk="toluca" />;
  if (page === metepec) return <Watch desk="metepec" />;
  if (page === contracts) return <ContractDirectory />;
  if (townPages.includes(page)) return <TownContracts town={detailed[townPages.indexOf(page)]} page={page} />;
  if (reportage.includes(page)) return <Report page={page} />;
  if (page === rain) return <Monterrey />;
  if (page === reports)
    return (
      <>
        <Structured page={reports} />
        <MapExplorer defaultMode="pins" title="Reportes por colonia" />
      </>
    );
  return <Info page={page} />;
}
