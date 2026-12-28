import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { areas, format, labels, orderedMetrics, percent, type Area } from "@miracalle/contracts/places.ts";
import { districtMap, districts, palette, shade } from "@miracalle/contracts/map.ts";
import { country, points } from "@miracalle/contracts/national.ts";
import lights from "@miracalle/contracts/chalco.json";
import { grid, gridColor } from "@miracalle/contracts/grid.ts";
import { periods, shortName, estimate } from "@miracalle/contracts/surveys.ts";
import { serviceArea } from "@miracalle/contracts/service-data.ts";
import { servicePath, serviceValue } from "@miracalle/contracts/services.ts";
import { ServicePreview } from "./service-preview";
import { UrbanPreview } from "./urban-preview";
import { regions, regionPath, urbanCountry, measure, urbanPercent } from "@miracalle/contracts/urban.ts";
import { icons, type IconName } from "@miracalle/contracts/icons.ts";
import {
  home,
  heat,
  environment,
  chalco,
  series,
  serviceGrid,
  national,
  guidePages,
  compare,
  compareTowns,
  updates,
  mx,
  guides,
  app,
  catalog,
  methods,
  help,
  privacyPage,
  termsPage,
  archive,
  toluca,
  newsroom,
  watch,
  metepec,
  reportage,
  contracts,
  townPages,
  rain,
  suac,
  type PageInfo,
} from "./site";
import { articles, deskNames, tones } from "./articles";
import { detailed, millions, stateOf } from "./towns";

const ink = "#141d30",
  blue = "#1646dc",
  paper = "#f4f6fa";
const read = (path: string) => readFile(join(process.cwd(), "../../node_modules/@expo-google-fonts/dm-sans", path));
const fonts = Promise.all([read("700Bold/DMSans_700Bold.ttf"), read("900Black/DMSans_900Black.ttf")]);

type Feature = {
  heading: string;
  subtitle: string;
  credit: string;
  color: string;
} & ({ icon: IconName; offset: number } | { mark: string });
const pink = "#ffd8b6",
  mint = "#a7ebd3",
  lilac = "#d8c6ff",
  sun = "#ffce57";
const features = new Map<PageInfo, Feature>([
  [
    updates,
    {
      heading: "Novedades",
      subtitle: "Mapas, datos y guías",
      credit: "Publicaciones de Miracalle",
      icon: "activity",
      offset: 344,
      color: lilac,
    },
  ],
  [
    mx,
    {
      heading: "Ciudades de México",
      subtitle: "91 áreas urbanas",
      credit: "INEGI · ENSU · Septiembre de 2026",
      icon: "pin",
      offset: 200,
      color: mint,
    },
  ],
  [
    compare,
    {
      heading: "Compara dos zonas",
      subtitle: "Ciudades y colonias de CDMX",
      credit: "INEGI · ENSU y ADIP · Locatel",
      icon: "compare",
      offset: 44,
      color: sun,
    },
  ],
  [
    compareTowns,
    {
      heading: "Compara municipios",
      subtitle: "Ocho indicadores de la calle",
      credit: "INEGI · Censo 2020 · Cálculos de Miracalle",
      icon: "compare",
      offset: 320,
      color: mint,
    },
  ],
  [
    guides,
    {
      heading: "Dónde reportar",
      subtitle: "Guías de servicios públicos",
      credit: "Baches, fugas de agua y alumbrado",
      icon: "book",
      offset: 55,
      color: pink,
    },
  ],
  [
    app,
    {
      heading: "Descarga Miracalle",
      subtitle: "Para iPhone y Android",
      credit: "Gratis en México · App Store y Google Play",
      icon: "download",
      offset: 310,
      color: mint,
    },
  ],
  [
    catalog,
    {
      heading: "Datos abiertos",
      subtitle: "Archivos CSV para descargar",
      credit: "Datos de INEGI y ADIP · Locatel",
      icon: "chart",
      offset: 13,
      color: lilac,
    },
  ],
  [
    methods,
    {
      heading: "Fuentes y metodología",
      subtitle: "Cómo se hicieron los mapas",
      credit: "Cifras originales, cálculos y límites",
      icon: "book",
      offset: 180,
      color: mint,
    },
  ],
  [
    help,
    {
      heading: "Centro de ayuda",
      subtitle: "Preguntas frecuentes",
      credit: "Mapas, comparaciones y correcciones",
      icon: "info",
      offset: 352,
      color: sun,
    },
  ],
  [
    privacyPage,
    {
      heading: "Aviso de privacidad",
      subtitle: "Tus datos en Miracalle",
      credit: "Uso y eliminación de datos",
      icon: "shield",
      offset: 78,
      color: mint,
    },
  ],
  [
    termsPage,
    {
      heading: "Términos de uso",
      subtitle: "Usar Miracalle",
      credit: "Cifras históricas y reportes",
      icon: "check",
      offset: 348,
      color: lilac,
    },
  ],
  [
    archive,
    {
      heading: "Locatel en CDMX",
      subtitle: "675,613 solicitudes · 8 temas",
      credit: "ADIP · Junio de 2019 a diciembre de 2022 · CC BY 4.0",
      icon: "activity",
      offset: 138,
      color: sun,
    },
  ],
  [
    toluca,
    {
      heading: "Baches en Toluca",
      subtitle: "66 obras de pavimentación",
      credit: "Ayuntamiento de Toluca · Obras de 2024",
      icon: "report",
      offset: 342,
      color: pink,
    },
  ],
  [
    watch,
    {
      heading: "El dinero de Toluca",
      subtitle: "Investigaciones",
      credit: "Contratos, obras y sesiones de Cabildo",
      icon: "search",
      offset: 270,
      color: sun,
    },
  ],
  [
    metepec,
    {
      heading: "El dinero de Metepec",
      subtitle: "Investigaciones",
      credit: "Auditorías, contratos y sesiones de Cabildo",
      icon: "search",
      offset: 120,
      color: mint,
    },
  ],
  [
    newsroom,
    {
      heading: "A dónde va el dinero",
      subtitle: "Investigaciones",
      credit: "México, Toluca y Metepec",
      icon: "search",
      offset: 44,
      color: pink,
    },
  ],
  [
    contracts,
    {
      heading: "Contratos por municipio",
      subtitle: "Compras MX · 2024 a 2026",
      credit: "Montos, fechas y enlace a cada expediente",
      icon: "search",
      offset: 200,
      color: lilac,
    },
  ],
  ...detailed.map((t, i): [PageInfo, Feature] => [
    townPages[i],
    {
      heading: t.name,
      subtitle: "Contratos públicos · " + stateOf(t).name,
      credit: "Compras MX · 2024 a 2026",
      mark: millions(t.total),
      color: [mint, sun, lilac, pink][i % 4],
    },
  ]),
  ...articles.map((a, i): [PageInfo, Feature] => [
    reportage[i],
    {
      heading: a.title,
      subtitle: deskNames[a.desk] + " · " + a.topic,
      credit: "Investigación con registros públicos",
      mark: a.mark,
      color: tones[a.topic],
    },
  ]),
  [
    rain,
    {
      heading: "Lluvia y baches",
      subtitle: "Monterrey · 2019",
      credit: "Civix y ECMWF · Open-Meteo",
      icon: "water",
      offset: 194,
      color: lilac,
    },
  ],
  [
    suac,
    {
      heading: "Consulta tu folio SUAC",
      subtitle: "Ciudad de México",
      credit: "Guía del portal de Locatel",
      icon: "search",
      offset: 35,
      color: sun,
    },
  ],
  [
    guidePages[0],
    {
      heading: "Cómo reportar un bache",
      subtitle: "Guía de atención ciudadana",
      credit: "CDMX, Toluca, Guadalajara y Monterrey",
      icon: "report",
      offset: 350,
      color: sun,
    },
  ],
  [
    guidePages[1],
    {
      heading: "Fugas de agua",
      subtitle: "Dónde reportar en CDMX",
      credit: "Guía de atención ciudadana",
      icon: "water",
      offset: 0,
      color: mint,
    },
  ],
  [
    guidePages[2],
    {
      heading: "Fallas de alumbrado",
      subtitle: "Cómo reportar una luminaria",
      credit: "CDMX, Toluca y Guadalajara",
      icon: "light",
      offset: 120,
      color: lilac,
    },
  ],
]);

function Illustration({ feature, src }: { feature: Feature; src: string }) {
  if ("mark" in feature)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 470,
          height: 448,
          borderRadius: 62,
          backgroundColor: feature.color,
          fontSize: feature.mark.length > 7 ? 84 : 116,
          fontWeight: 900,
          letterSpacing: -5,
        }}
      >
        {feature.mark}
      </div>
    );
  return (
    <div style={{ display: "flex", width: 486, height: 448 }}>
      <div style={{ display: "flex", width: 486, height: 448, borderRadius: 62, overflow: "hidden" }}>
        <img
          alt=""
          width={854}
          height={448}
          src={src}
          style={{ position: "absolute", left: -feature.offset, top: 0 }}
        />
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "absolute",
          width: 136,
          height: 136,
          borderRadius: 68,
          backgroundColor: feature.color,
          top: 332,
          left: -30,
          border: "10px solid " + paper,
        }}
      >
        <svg width={66} height={66} viewBox="0 0 24 24">
          <path
            d={icons[feature.icon]}
            stroke={ink}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

function Mark() {
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 46, letterSpacing: -2, fontWeight: 900 }}>
      <svg width={62} height={62} viewBox="0 0 100 100">
        <path fill={blue} d="M50 2C25 2 7 20 7 43c0 18 15 34 38 53q5 4 10 0c23-19 38-35 38-53C93 20 75 2 50 2Z" />
        <path fill={paper} d="M17 43c19-29 47-29 66 0-19 29-47 29-66 0Z" />
        <circle cx="50" cy="43" r="16" fill={blue} />
        <circle cx="55" cy="38" r="6" fill="#ffbb3e" />
      </svg>
      <span style={{ marginLeft: 8 }}>Miracalle</span>
    </div>
  );
}

function Bars({ area }: { area: Area }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 505,
        padding: 44,
        background: "white",
        borderRadius: 30,
      }}
    >
      <div style={{ color: blue, fontSize: 24, marginBottom: 12 }}>Percepción de adultos</div>
      {orderedMetrics(area)
        .slice(0, 3)
        .map((metric) => (
          <div key={metric.index} style={{ display: "flex", flexDirection: "column", marginTop: 27 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: 34,
                letterSpacing: -1,
              }}
            >
              <span>{labels[metric.index]}</span>
              <span style={{ fontWeight: 900 }}>{percent(metric.value)}</span>
            </div>
            <div style={{ display: "flex", marginTop: 12, borderRadius: 12, height: 18, background: "#e9ecf6" }}>
              <div style={{ background: blue, width: metric.value + "%", borderRadius: 12 }} />
            </div>
          </div>
        ))}
    </div>
  );
}

function Geography({ page }: { page: PageInfo }) {
  if (page === series)
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 493,
          padding: 40,
          background: "white",
          borderRadius: 30,
        }}
      >
        <div style={{ color: blue, fontSize: 24, marginBottom: 10 }}>Adultos que mencionaron baches</div>
        {periods.map((period) => {
          const { value } = estimate(undefined, 1, period);
          return (
            <div key={period} style={{ display: "flex", flexDirection: "column", marginTop: 17 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 27, letterSpacing: -1 }}>
                <span>{shortName(period)}</span>
                <span style={{ fontWeight: 900 }}>{percent(value)}</span>
              </div>
              <div style={{ display: "flex", marginTop: 6, borderRadius: 9, height: 12, background: "#e9ecf6" }}>
                <div style={{ background: blue, width: value + "%", borderRadius: 9 }} />
              </div>
            </div>
          );
        })}
      </div>
    );
  if (page === serviceGrid)
    return (
      <svg width={460} height={486} viewBox={districts.view}>
        <defs>
          {districts.vectors.map((b) => (
            <clipPath id={"zone-" + b.code} key={b.code}>
              <path d={b.path} clipRule="evenodd" />
            </clipPath>
          ))}
        </defs>
        {districts.vectors.map((b) => (
          <path key={b.code} d={b.path} fill="#edeadf" stroke="#999db8" strokeWidth={1.8} fillRule="evenodd" />
        ))}
        {grid.cells
          .filter((c) => c.counts.bacheo)
          .map((cell, i) => (
            <rect
              key={i}
              clipPath={"url(#zone-" + cell.code + ")"}
              x={cell.x - grid.width / 2}
              y={cell.y - grid.height / 2}
              width={grid.width - 0.35}
              height={grid.height - 0.35}
              fill={gridColor(cell.counts.bacheo!)}
            />
          ))}
      </svg>
    );
  if (page === national)
    return (
      <svg width={556} height={397} viewBox="-12 -12 1250 850">
        {country.vectors.map((v) => (
          <path key={v.code} d={v.path} fill="#e1e8fd" stroke="#8196d4" strokeWidth={2} fillRule="evenodd" />
        ))}
        {points.map((v) => (
          <circle key={v.id} cx={v.point[0]} cy={v.point[1]} r={9} fill={blue} stroke="#fff" strokeWidth={2} />
        ))}
      </svg>
    );
  if (page === chalco)
    return (
      <svg width={535} height={400} viewBox="40 20 960 600">
        <defs>
          <clipPath id="chalco">
            <path d={lights.boundary} />
          </clipPath>
        </defs>
        <path d={lights.boundary} stroke={ink} strokeWidth={3} fill="#f3efdf" />
        {lights.cells.map((cell, i) => (
          <rect
            clipPath="url(#chalco)"
            x={cell.x - 14}
            y={cell.y - 15}
            key={i}
            width="28"
            height="30"
            fill={palette[shade(cell.count, [10, 16, 25, 35, 50, 65])]}
          />
        ))}
      </svg>
    );
  return (
    <svg width={460} height={486} viewBox={districts.view}>
      {districtMap(1, false).entries.map((row) => (
        <path key={row.code} d={row.path} fill={palette[row.level]} stroke={paper} strokeWidth={4} fillRule="evenodd" />
      ))}
    </svg>
  );
}

export async function renderPreview(page: PageInfo) {
  const [bold, heavy] = await fonts;
  const feature = features.get(page);
  const mapPage = page === heat || page === home;
  const mapArt = mapPage
    ? "data:image/jpeg;base64," + (await readFile(join(process.cwd(), "public/previews/mapa-social.jpg"), "base64"))
    : "";
  const art = feature
    ? "data:image/jpeg;base64," + (await readFile(join(process.cwd(), "public/previews/calle.jpg"), "base64"))
    : "";
  const area = areas.find((a) => a.path === page.path);
  const region = regions.find((r) => regionPath(r) === page.path);
  const serviceRegion = regions.find((r) => servicePath(r) === page.path);
  const service = serviceRegion || page.path === servicePath() ? serviceArea(serviceRegion) : undefined;
  const census = region ?? (page === environment ? urbanCountry : undefined);
  const heading =
    feature?.heading ??
    service?.name ??
    census?.name ??
    area?.name ??
    (page === series
      ? "Servicios por trimestre"
      : page === serviceGrid
        ? "Bacheo por zona en CDMX"
        : page === national
          ? "Servicios en México"
          : page === chalco
            ? "Alumbrado en Chalco"
            : page === home
              ? "Reportes de tu calle"
              : "Mapa de calor de CDMX");
  const longest = Math.max(...heading.split(/[ -]/).map((word) => word.length));
  const headingSize = feature
    ? heading.length >= 30
      ? 62
      : longest >= 11 || heading.length >= 20
        ? 73
        : 82
    : longest >= 14
      ? 66
      : longest >= 12 || heading.length > 19
        ? 70
        : 85;
  const subtitle = service
    ? serviceValue(service.values[0], 0) + " de luminarias fuera de servicio en inventarios completos"
    : feature
      ? feature.subtitle
      : census
        ? urbanPercent(measure(census, 0, 0).value) + " de manzanas con banqueta en todas sus vialidades"
        : (area?.state ??
          (page === series
            ? "México · 91 áreas urbanas"
            : page === serviceGrid
              ? format(grid.summary.bacheo.shown) + " solicitudes en el mapa"
              : page === national
                ? "91 áreas urbanas"
                : page === chalco
                  ? "40 zonas · 1,001 solicitudes"
                  : page === home
                    ? "Baches, fugas y alumbrado"
                    : "Solicitudes por colonia"));
  const credit = mapPage
    ? "ADIP · Locatel 2022 · INEGI · © OpenStreetMap"
    : service
      ? "INEGI · Año 2024 · CNGMD 2025 · Cálculos de Miracalle"
      : feature
        ? feature.credit
        : census
          ? "INEGI · Censo 2020 · Cálculos de Miracalle"
          : page === series
            ? "INEGI · ENSU · Septiembre de 2025 a septiembre de 2026"
            : page === serviceGrid
              ? "ADIP · Locatel 2019–2022 · CC BY 4.0 · Límites de INEGI"
              : page === chalco
                ? "Servicios Públicos de Chalco · Junio de 2026 · INEGI"
                : "INEGI · ENSU · Septiembre de 2026";
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "52px 62px",
        backgroundColor: paper,
        color: ink,
        fontFamily: "DM",
        fontWeight: 700,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
        <Mark />
        <div
          style={{ display: "flex", flexDirection: "column", width: feature ? 548 : area ? 536 : 520, marginTop: -14 }}
        >
          <div style={{ color: blue, fontSize: 29, lineHeight: 1.2, marginBottom: 18 }}>{subtitle}</div>
          <div style={{ fontSize: headingSize, letterSpacing: -3.2, fontWeight: 900, lineHeight: 1.03 }}>
            {heading.replace("-", "- ")}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 26,
            color: "#384469",
          }}
        >
          <span>{credit}</span>
          <span style={{ color: blue }}>miracalle.mx</span>
        </div>
      </div>
      <div style={{ display: "flex", position: "absolute", right: 62, top: 52, height: 472, alignItems: "center" }}>
        {mapPage ? (
          <img src={mapArt} alt="" width={455} height={480} style={{ borderRadius: 30 }} />
        ) : service ? (
          <ServicePreview region={serviceRegion} />
        ) : feature ? (
          <Illustration feature={feature} src={art} />
        ) : census ? (
          <UrbanPreview region={region} />
        ) : area ? (
          <Bars area={area} />
        ) : (
          <Geography page={page} />
        )}
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "DM", weight: 700, data: bold },
        { name: "DM", weight: 900, data: heavy },
      ],
    },
  );
}
