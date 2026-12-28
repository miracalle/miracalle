import type { Metadata } from "next";
import { appPackage } from "@miracalle/contracts/integrity.ts";
import { servicePath } from "@miracalle/contracts/services.ts";
import {
  regions,
  regionPath,
  environmentPath,
  measure,
  urbanPercent,
  inRegion,
  describeRegion,
  type Region,
} from "@miracalle/contracts/urban.ts";
import { articles, type Article, type Desk } from "./articles";
import { detailed, townInfo } from "./towns";
import { areas, labels, orderedMetrics, percent, type Area } from "@miracalle/contracts/places.ts";

const base = new URL(process.env.MIRACALLE_ORIGIN || "http://localhost:3214");
if (
  base.pathname !== "/" ||
  base.search ||
  base.hash ||
  base.username ||
  base.password ||
  (base.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(base.hostname))
)
  throw Error("MIRACALLE_ORIGIN debe ser un origen HTTPS.");
export const origin = base.origin;
export const organization = "https://github.com/miracalle";
export const repository = organization + "/miracalle";
export const appStoreId = "6847357785";
export const appStoreUrl = "https://apps.apple.com/mx/app/miracalle-servicios-urbanos/id" + appStoreId;
export const googlePlayUrl = "https://play.google.com/store/apps/details?id=" + appPackage;
export const correctionForm = repository + "/issues/new?template=corregir-datos.yml";
export const production = base.protocol === "https:" && process.env.MIRACALLE_INDEX === "enabled";
export const url = (path: string) => new URL(path, origin).href;
export const defaultImage = "/tarjetas/inicio.png";
export type PageInfo = {
  path: string;
  title: string;
  description: string;
  kind?: "CollectionPage" | "AboutPage" | "ContactPage" | "NewsArticle";
  noindex?: boolean;
  headline?: string;
  published?: string;
};
export const updates: PageInfo = {
  path: "/novedades",
  title: "Novedades de los mapas y datos de Miracalle",
  description:
    "Sigue las nuevas guías, mapas y series de servicios urbanos en México. Revisa qué cambió, cuándo lo publicó Miracalle y de dónde provienen los datos.",
  kind: "CollectionPage",
};
export const feed = "/novedades.xml";
export const home: PageInfo = {
  path: "/",
  title: "Miracalle · Reportes y servicios públicos en México",
  description:
    "Prepara un reporte de tu calle. Busca solicitudes de baches, fugas y alumbrado por colonia en el mapa de calor de CDMX y Chalco.",
};
export const mx: PageInfo = {
  path: "/mx",
  title: "Servicios públicos por ciudad en México",
  description:
    "Explora 91 áreas urbanas con datos del INEGI. Compara la percepción de baches, agua, transporte y otros siete servicios con intervalos de confianza.",
  kind: "CollectionPage",
};
export const compareTowns: PageInfo = {
  path: "/comparar/municipios",
  title: "Compara las calles de dos municipios de México",
  description:
    "Compara banquetas, alumbrado, ciclovías y otros cinco indicadores de dos municipios o alcaldías. Revisa cuántas manzanas observó el INEGI en 2020.",
};
export const compare: PageInfo = {
  path: "/comparar",
  title: "Compara ciudades y colonias de CDMX",
  description:
    "Compara dos áreas urbanas de la ENSU o dos colonias de Ciudad de México con solicitudes históricas de Locatel. Elige los temas que necesitas revisar.",
};
export const guides: PageInfo = {
  path: "/guias",
  title: "Dónde reportar problemas en tu calle",
  description:
    "Cómo documentar y dar seguimiento a baches, fugas de agua o fallas de alumbrado. Encuentra los canales oficiales de tu ciudad.",
  kind: "CollectionPage",
};
export const chalco: PageInfo = {
  path: "/mx/estado-de-mexico/chalco/alumbrado",
  title: "Mapa de alumbrado y reportes de baches en Chalco",
  description:
    "Explora 1,204 reportes de luminarias en Chalco, Estado de México. Consulta el mapa con 40 zonas y revisa el archivo de 75 solicitudes de bacheo.",
};
export const serviceGrid: PageInfo = {
  path: "/mapa/cdmx/solicitudes",
  title: "Mapa de reportes por zona en CDMX",
  description:
    "Ubica solicitudes históricas de bacheo, alumbrado, agua y otros cinco servicios en CDMX. Consulta las zonas por alcaldía y los datos faltantes de Locatel.",
};
export const series: PageInfo = {
  path: "/datos/ensu",
  title: "ENSU · Servicios urbanos en México por trimestre",
  description:
    "Sigue lo que perciben los adultos en 91 zonas de México de septiembre de 2025 a septiembre de 2026. Consulta cinco trimestres de la ENSU y sus intervalos.",
};
export const environment: PageInfo = {
  path: environmentPath,
  title: "Mapa de banquetas y servicios urbanos en México",
  description:
    "Busca tu municipio y consulta la cobertura de banquetas, alumbrado, rampas y cinco servicios más. Explora 1,512,867 manzanas del Censo 2020 del INEGI.",
};
export const regionInfo = (r: Region): PageInfo => ({
  path: regionPath(r),
  title: "Banquetas y servicios en " + inRegion(r),
  description: `Censo 2020. En ${inRegion(r)}, el ${urbanPercent(measure(r, 0, 0).value)} de las manzanas con datos tenía banqueta en todas sus calles. Explora 8 indicadores en ${r.units} ${describeRegion(r)}.`,
});
export const regionPages = regions.map(regionInfo);
export const services: PageInfo = {
  path: servicePath(),
  title: "Mapa de alumbrado, fugas y pipas en México",
  description:
    "Consulta las luminarias fuera de servicio y las solicitudes de alumbrado, fugas de agua y pipas en 2,478 municipios y alcaldías. Datos del INEGI de 2024.",
};
export const serviceInfo = (r: Region): PageInfo => ({
  path: servicePath(r),
  title: "Alumbrado, fugas y pipas en " + inRegion(r),
  description:
    "Mapa de luminarias fuera de servicio y solicitudes de alumbrado, fugas y pipas por " +
    (r.code === "09" ? "alcaldía" : "municipio") +
    " en " +
    inRegion(r) +
    ". Datos de 2024 del INEGI.",
});
export const servicePages = [services, ...regions.map(serviceInfo)];
export const national: PageInfo = {
  path: "/mapa/mexico",
  title: "Mapa de servicios públicos en 91 zonas de México",
  description:
    "Explora cinco trimestres de la ENSU del INEGI. Localiza 91 áreas de México y revisa qué porcentaje de adultos mencionó baches, agua y ocho temas más.",
};
export const heat: PageInfo = {
  path: "/mapa",
  title: "Mapa de calor de baches y servicios en CDMX",
  description:
    "Mapa de calor de solicitudes de Locatel en 2022. Busca tu colonia, abre un reporte de bacheo, agua o alumbrado y consulta su fecha y estado.",
};
export const reports: PageInfo = {
  noindex: true,
  path: "/reportes",
  title: "Solicitudes por colonia en CDMX y Chalco",
  description:
    "Consulta por colonia las solicitudes de bacheo, agua y alumbrado de Locatel en 2022 y las de luminarias que publicó Chalco en 2026.",
  kind: "CollectionPage",
};
export const methods: PageInfo = {
  path: "/fuentes",
  title: "Fuentes y metodología",
  description:
    "Consulta los datos del INEGI, las solicitudes de Locatel y los expedientes de obra pública. Conoce los límites y cómo pedir una corrección.",
  kind: "AboutPage",
};
export const help: PageInfo = {
  path: "/ayuda",
  title: "Ayuda y contacto de Miracalle",
  description:
    "Aprende a leer los mapas de Miracalle, comparte una vista, administra tus borradores privados y consulta cómo corregir un dato o canal.",
  kind: "ContactPage",
};
export const privacyPage: PageInfo = {
  path: "/privacidad",
  title: "Aviso de privacidad de Miracalle",
  description:
    "Consulta qué datos se quedan en tu dispositivo, cómo eliminar borradores y qué ocurre cuando compartes el texto o visitas un sitio externo.",
};
export const termsPage: PageInfo = {
  path: "/terminos",
  title: "Términos de uso de Miracalle",
  description:
    "Consulta las condiciones de uso de Miracalle, los límites de las cifras históricas y cómo documentar un problema sin exponer datos personales.",
};
export const app: PageInfo = {
  path: "/app",
  title: "Descarga la app para iPhone y Android",
  description:
    "Descarga Miracalle gratis en México desde el App Store o Google Play. Guarda reportes con foto y consulta mapas sin conexión en la versión web.",
};
export const catalog: PageInfo = {
  path: "/datos",
  title: "Datos abiertos de servicios públicos en México",
  description:
    "Descarga en CSV los datos de alumbrado y agua de 2024, el entorno urbano del Censo 2020, cinco trimestres de la ENSU y las solicitudes de Locatel en CDMX.",
  kind: "CollectionPage",
};
export const archive: PageInfo = {
  path: "/datos/locatel-cdmx",
  title: "Reportes a Locatel en CDMX de 2019 a 2022",
  description:
    "Consulta las 675,613 solicitudes de servicios urbanos de ocho temas. Explora la serie mensual de bacheo, agua, alumbrado y otros servicios de CDMX.",
};
export const toluca: PageInfo = {
  path: "/mx/estado-de-mexico/toluca/baches",
  title: "Baches en Toluca y 66 obras de pavimentación",
  description:
    "Busca tu calle en 66 obras de pavimentación de Toluca de 2024. Consulta cuánto se pagó, qué percibieron los vecinos en 2026 y cómo reportar un bache.",
};
export const watch: PageInfo = {
  path: "/investigaciones/toluca",
  title: "Toluca: a dónde va el dinero público",
  description:
    "Investigaciones sobre pozos, obras, contratos y fiestas que Toluca paga con dinero público, con montos, fechas y enlaces a cada expediente.",
  kind: "CollectionPage",
};
export const metepec: PageInfo = {
  path: "/investigaciones/metepec",
  title: "Metepec: a dónde va el dinero público",
  description:
    "Auditorías, deudas, nómina y obras de Metepec, con montos, citas de cada documento, contratos con fondos federales y sesiones de Cabildo.",
  kind: "CollectionPage",
};
export const newsroom: PageInfo = {
  path: "/investigaciones",
  title: "Investigaciones sobre el dinero público",
  description:
    "Obras sin concurso, contratos publicados tarde y gastos sin comprobar según las auditorías. Notas de México, Toluca y Metepec con enlace a cada expediente.",
  kind: "CollectionPage",
};
export const contracts: PageInfo = {
  path: "/contratos",
  title: "Contratos públicos por municipio en México",
  description:
    "Busca tu municipio y consulta los contratos que registró en Compras MX de 2024 a 2026: cuánto costaron, si hubo concurso y cuándo se firmaron.",
  kind: "CollectionPage",
};
export const desks: Record<Desk, PageInfo> = { mexico: newsroom, toluca: watch, metepec };
export const articlePath = (article: Article) => `/investigaciones/${article.desk}/${article.slug}`;
export const townPages = detailed.map(townInfo);
export const reportage = articles.map((a): PageInfo => ({
  path: articlePath(a),
  title: a.title,
  description: a.description,
  kind: "NewsArticle",
  headline: a.headline,
  published: a.date,
}));
export const rain: PageInfo = {
  path: "/investigaciones/lluvia-y-baches-en-monterrey",
  title: "Lluvia y baches en Monterrey durante 2019",
  description:
    "Compara nueve meses de avisos de baches de Civix con dos estimaciones de lluvia en Monterrey. Cambia el desfase y revisa cómo varía la relación.",
};
export const suac: PageInfo = {
  path: "/guias/suac-cdmx",
  title: "SUAC CDMX · Cómo reportar y consultar tu folio",
  description:
    "Consulta tu folio SUAC en el portal de Locatel o inicia una solicitud en CDMX. Prepara el cruce, identifica el servicio y guarda la respuesta.",
};
export const guidePages: PageInfo[] = [
  {
    path: "/guias/como-reportar-un-bache",
    title: "Cómo reportar un bache en CDMX y otras ciudades",
    description:
      "Dónde reportar baches en CDMX, Toluca, Guadalajara y Monterrey. Consulta los canales oficiales, qué anotar y cómo pedir el folio.",
  },
  {
    path: "/guias/reportar-fuga-de-agua-cdmx",
    title: "Cómo reportar una fuga de agua en CDMX",
    description:
      "Consulta la Línea H2O *426 de SEGIAGUA y el portal de Locatel. Identifica la fuga, prepara la ubicación y conserva el folio para darle seguimiento.",
  },
  {
    path: "/guias/reportar-alumbrado-publico",
    title: "Cómo reportar una falla de alumbrado público",
    description:
      "Ubica una luminaria apagada y consulta cómo reportarla en CDMX, Toluca o Guadalajara. Aprende qué referencias ayudan a identificar el poste correcto.",
  },
];
export const cityInfo = (area: Area): PageInfo => {
  const [first, second] = orderedMetrics(area);
  return {
    path: area.path,
    title: `Servicios públicos en ${area.name}${area.district && area.name.length <= 18 ? ", CDMX" : ""}`,
    description: `En ${area.name}, el ${percent(first.value)} mencionó ${labels[first.index].toLowerCase()} y el ${percent(second.value)} señaló ${labels[second.index].toLowerCase()}. Compara diez temas con la ENSU de septiembre de 2026.`,
  };
};
export const cities = areas.map(cityInfo);
export const general = [
  home,
  national,
  series,
  updates,
  heat,
  serviceGrid,
  chalco,
  mx,
  compare,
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
  ...reportage,
  contracts,
  ...townPages,
  rain,
  suac,
  ...guidePages,
];
export function preview(page: PageInfo) {
  const local = regions.find((r) => servicePath(r) === page.path);
  if (page.path === services.path || local)
    return {
      path: "/tarjetas/servicios-" + (local?.slug ?? "mexico") + ".png",
      alt:
        "Luminarias fuera de servicio en " +
        (local?.name ?? "México") +
        " para inventarios completos de 2024, con datos del INEGI",
    };
  const region = regions.find((r) => regionPath(r) === page.path);
  if (page === environment || region)
    return {
      path: "/tarjetas/entorno-" + (region?.slug ?? "mexico") + ".png",
      alt: "Manzanas con banqueta en todas sus vialidades en " + (region?.name ?? "México") + " · Censo 2020 del INEGI",
    };
  const place = areas.find((a) => a.path === page.path);
  if (place)
    return {
      path: "/tarjetas/area-" + place.id + ".png",
      alt: "Principales problemas de servicios percibidos en " + place.name + " según la ENSU de septiembre de 2026",
    };
  if (page === serviceGrid)
    return {
      path: "/tarjetas/locatel.png",
      alt: "Mapa de solicitudes históricas de bacheo por zona de CDMX, 2019 a 2022",
    };
  if (page === heat)
    return {
      path: "/tarjetas/cdmx.png",
      alt: "Mapa de calor de solicitudes de servicios por colonia en CDMX, Locatel 2022",
    };
  if (page === series)
    return {
      path: "/tarjetas/ensu.png",
      alt: "Cinco trimestres de percepción de baches en las áreas urbanas de la ENSU del INEGI",
    };
  if (page === national)
    return { path: "/tarjetas/mexico.png", alt: "Mapa de las 91 áreas urbanas de la ENSU en México" };
  if (page === chalco)
    return { path: "/tarjetas/chalco.png", alt: "Reportes de luminarias por cuadrícula en Chalco, Estado de México" };
  if (page.path !== home.path && !page.noindex)
    return {
      path: "/tarjetas/pagina-" + page.path.slice(1).replaceAll("/", "-") + ".png",
      alt: page.title + " · Miracalle",
    };
  return { path: defaultImage, alt: "Miracalle, reportes de tu calle y mapa de solicitudes de Locatel en CDMX, 2022" };
}
export function metadata(page: PageInfo): Metadata {
  const title = page.path === "/" ? page.title : page.title + " | Miracalle";
  const { description } = page;
  const image = preview(page);
  return {
    title,
    description,
    alternates: {
      canonical: url(page.path),
      types: { "application/atom+xml": [{ url: url(feed), title: "Miracalle · Novedades" }] },
    },
    robots: { index: production && !page.noindex, follow: true, "max-image-preview": "large" },
    openGraph: {
      ...(page.published ? { type: "article", publishedTime: page.published } : { type: "website" }),
      locale: "es_MX",
      url: url(page.path),
      title,
      description,
      siteName: "Miracalle",
      images: [{ url: url(image.path), width: 1200, height: 630, alt: image.alt }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: url(image.path), alt: image.alt }] },
  };
}
