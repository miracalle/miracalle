import {
  channels,
  water,
  notice,
  byId,
  ensu,
  locatel,
  email,
  archiveNote,
  sourceNote,
} from "@miracalle/contracts/places.ts";
import refs from "@miracalle/contracts/references.json";
import { localitySource, osmSource, osmDataset, streetSource } from "@miracalle/contracts/streets.ts";
import { safety } from "@miracalle/contracts/reports.ts";
import {
  privatePrivacy,
  privateTerms,
  privacy,
  terms,
  zonePrivacy,
  zoneTerms,
  dataPolicy,
} from "@miracalle/contracts/policy.ts";
import {
  privacyPage,
  termsPage,
  help,
  correctionForm,
  methods,
  compare,
  suac,
  guides,
  serviceGrid,
  guidePages,
  archive,
  toluca,
  rain,
  type PageInfo,
} from "./site";
import { Header, Official, ReadMore } from "./components";

const full = process.env.MIRACALLE_REPORTS === "enabled";
const zones = process.env.MIRACALLE_REPORTS === "zones";
const publishing = full || zones;
const sitePrivacy = zones ? zonePrivacy : full ? privacy : privatePrivacy;
const siteTerms = zones ? zoneTerms : full ? terms : privateTerms;
const publisher = process.env.MIRACALLE_PUBLISHER?.trim();
const address = process.env.MIRACALLE_ADDRESS?.trim();
if (full && (!publisher || !address)) throw Error("Faltan los datos del responsable para el aviso de privacidad.");

const official = [channels.cdmx, channels.toluca, channels.guadalajara, channels.monterrey];
const steps = [
  [
    "Anota la calle, entre qué cruces está el daño, el sentido del tránsito y el carril. Una esquina conocida ayuda más que un número de casa.",
    "Si puedes hacerlo desde la banqueta y sin exponerte, toma una foto que permita reconocer el entorno. En el chat de Locatel de CDMX se solicita la ubicación y una foto. Por teléfono puedes describir el daño.",
    "Distingue una falla en el pavimento de una excavación abierta o una tapa ausente. Si está en una carretera, confirma si la atiende el municipio, el estado o la federación.",
  ],
  [
    "Identifica desde un lugar seguro si el agua brota de la banqueta, de la calle o de una toma. No manipules la red.",
    "Anota el cruce, la colonia, la alcaldía, la hora en que viste el flujo y si continúa. Evita compartir datos de vecinos o imágenes del interior de viviendas.",
    "Llama a la Línea H2O *426 de SEGIAGUA. También puedes iniciar una solicitud de servicios urbanos por el SUAC. Si ya tienes folio, consúltalo antes de abrir otra solicitud.",
  ],
  [
    "Distingue una lámpara apagada, una que parpadea y una cuadra completa sin iluminación. Si también se fue la luz en viviendas, consulta al proveedor del suministro.",
    "Anota el cruce, la acera y el número de poste solo si lo puedes leer a distancia. No toques cables ni te acerques a un registro abierto.",
    "Indica desde cuándo ocurre y en qué horario. Si se trata de una vía principal, pregunta quién tiene a cargo ese tramo.",
  ],
];
export function Guides() {
  return (
    <>
      <Header page={guides} tag="Orientación ciudadana" items={[suac, ...guidePages]} />
      <p className="callout">{safety}</p>
      <div className="three">
        {guidePages.map((g) => (
          <div className="panel" key={g.path}>
            <h2>
              <a href={g.path}>{g.title}</a>
            </h2>
            <p>{g.description}</p>
            <ReadMore page={g} label="Ver pasos" />
          </div>
        ))}
      </div>
      <section className="banner">
        <div>
          <div className="eyebrow">Ciudad de México</div>
          <h2>¿Ya tienes un folio SUAC?</h2>
          <p>Consulta el estado de tu solicitud con Locatel. No necesitas introducir tu folio en Miracalle.</p>
        </div>
        <a href={suac.path} className="btn">
          Cómo consultar mi folio
        </a>
      </section>
      <section className="block">
        <h2>Canales oficiales por ciudad</h2>
        <p>{notice} Una publicación en Miracalle no abre un trámite municipal.</p>
        <div className="pair-grid">
          {[...official, water].map((c) => (
            <Official key={c.title} contact={c} />
          ))}
        </div>
      </section>
      <p className="note">
        Consulta de fuentes el 14 de diciembre de 2026. Los canales y la competencia pueden cambiar.{" "}
        <a href="/ayuda">Avísanos si hay una corrección</a>.
      </p>
    </>
  );
}
export function Guide({ page }: { page: PageInfo }) {
  const index = guidePages.indexOf(page);
  const list = index === 0 ? official : index === 1 ? [water, channels.cdmx] : official.slice(0, 3);
  return (
    <>
      <Header
        page={page}
        parents={[guides]}
        tag="Guía práctica · México"
        lead={
          index === 1
            ? "En la Ciudad de México puedes llamar al *426 para reportar una fuga. También puedes iniciar una solicitud de servicios urbanos en Locatel."
            : page.description
        }
      />
      <div className="columns">
        <section className="prose">
          <p className="callout">
            {safety}{" "}
            <a href="https://www.gob.mx/sspc/es/articulos/sabes-cual-es-la-diferencia-entre-los-numeros-088-089-y-911?idiom=es">
              Orientación de la SSPC
            </a>
            .
          </p>
          <h2>Qué necesitas</h2>
          <ol>
            {steps[index].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h2>Cómo dar seguimiento</h2>
          <p>
            <a href={suac.path}>Pasos para consultar tu folio SUAC en CDMX</a>
          </p>
          <p>
            Pide el folio, anota la fecha y conserva el canal donde lo recibiste. En el{" "}
            <a href={channels.cdmx.url}>portal de Locatel</a> puedes consultar el estatus. En{" "}
            <a href={channels.guadalajara.url}>Guadalajara</a> el buscador admite un folio municipal.
          </p>
          <p>
            Si te notifican el cierre y el problema persiste, pregunta cómo agregar una nueva observación al mismo
            expediente. Mantén en privado tus datos de contacto y el folio.
          </p>
          {index === 0 ? (
            <>
              <h2>¿Qué se sabe de los baches?</h2>
              <p>
                En Toluca, la ENSU de septiembre de 2026 estimó que el 96.3 % de los adultos mencionó los baches como
                problema. El intervalo al 90 % fue de 93.7 a 99.0 %. Revisa{" "}
                <a href={toluca.path}>las obras de pavimentación</a> y{" "}
                <a href={byId.get("toluca")!.path}>la ficha de Toluca</a>.
              </p>
              <p>
                Consulta los{" "}
                <a href="https://www.jefaturadegobierno.cdmx.gob.mx/comunicacion/nota/reitera-adip-mecanismos-de-reporte-para-baches-que-toman-menos-de-3-minutos">
                  requisitos de la ADIP para CDMX
                </a>{" "}
                y el <a href="https://dgop.toluca.gob.mx/">tablero municipal de bacheo de Toluca</a>.
              </p>
            </>
          ) : (
            <>
              <h2>Antecedentes en CDMX</h2>
              <p>
                En el archivo de Locatel de junio de 2019 a diciembre de 2022 se registraron{" "}
                {index === 1 ? "80,581 solicitudes por fugas de agua" : "196,866 solicitudes por alumbrado"}. No
                equivalen a fallas distintas ni indican cuántas siguen pendientes.
              </p>
              <ReadMore page={archive} />
            </>
          )}
          {index === 2 && (
            <p>
              <a href="/mx/estado-de-mexico/chalco/alumbrado">Consulta el mapa de solicitudes de alumbrado de Chalco</a>
              .
            </p>
          )}
          <p className="note">
            Fuentes revisadas el 14 de diciembre de 2026. {notice} <a href="/ayuda">Sugerir corrección</a>.
          </p>
        </section>
        <aside>
          {list.map((c) => (
            <Official key={c.title} contact={c} />
          ))}
        </aside>
      </div>
      <section className="block">
        <h2>Otras guías</h2>
        <div className="stack">
          {guidePages
            .filter((g) => g !== page)
            .map((g) => (
              <ReadMore key={g.path} page={g} />
            ))}
        </div>
      </section>
    </>
  );
}
export function SuacGuide() {
  const portal = channels.cdmx.url;
  return (
    <>
      <Header
        page={suac}
        parents={[guides]}
        tag="Ciudad de México · Atención ciudadana"
        lead={
          <>
            ¿Ya hiciste un reporte? Abre el <a href={portal}>portal oficial de Locatel</a> y elige{" "}
            <b>Consulta por folio</b>. El número se escribe únicamente en el sitio del gobierno.
          </>
        }
      />
      <div className="columns">
        <article className="prose">
          <h2>Cómo consultar un folio SUAC</h2>
          <ol>
            <li>
              Busca el comprobante que recibiste al registrar la solicitud. Distingue el folio del número de teléfono o
              de una referencia de otro municipio.
            </li>
            <li>
              En el <a href={portal}>portal de atención ciudadana de CDMX</a>, abre la consulta. Si el campo ya muestra{" "}
              <b>SUAC-</b>, escribe la parte que sigue al prefijo sin repetirlo. Elige <b>Buscar</b>.
            </li>
            <li>
              Revisa la respuesta y guarda la fecha. Si la falla continúa, consulta a Locatel cómo aportar otra
              observación al expediente. Ten a mano el folio y evita publicarlo en redes sociales.
            </li>
          </ol>
          <p>
            Si no encuentras el folio, prueba la opción <b>Ver todos mis reportes</b> del portal o pide orientación a
            Locatel por teléfono al *0311. No podemos recuperar comprobantes oficiales.
          </p>
          <h2>Cómo iniciar un reporte en CDMX</h2>
          <p>
            El Sistema Unificado de Atención Ciudadana (SUAC) permite solicitar servicios públicos. Antes de abrir una
            solicitud, ubica la calle, el cruce, la colonia, la alcaldía y un punto de referencia visible desde la vía
            pública.
          </p>
          <p>
            En el portal selecciona <b>Iniciar reporte SUAC</b>. Sigue las indicaciones para tu servicio, revisa los
            datos y conserva el folio que te entregue la autoridad.
          </p>
          <h2>¿Qué información ayuda?</h2>
          <ul>
            <li>
              <a href={guidePages[0].path}>Para un bache</a>, indica el sentido del tránsito y el carril. La ADIP
              explica qué referencias y fotos se solicitan por chat.
            </li>
            <li>
              <a href={guidePages[1].path}>Para una fuga de agua</a>, describe de dónde sale y si sigue activa. SEGIAGUA
              también recibe reportes en *426.
            </li>
            <li>
              <a href={guidePages[2].path}>Para una luminaria apagada</a>, ubica la acera y señala si falla un solo
              poste o todo el tramo.
            </li>
          </ul>
          <p className="callout">{safety} No te acerques al peligro para obtener una foto.</p>
          <p className="note">
            {notice} Miracalle no recibe folios ni gestiona solicitudes. El{" "}
            <a href={archive.path}>archivo estadístico de Locatel</a> solo muestra conteos históricos.
          </p>
        </article>
        <aside>
          <section className="panel lilac">
            <h2>Portal de Locatel</h2>
            <p>Inicia una solicitud o revisa la respuesta directamente en el sitio de la Ciudad de México.</p>
            <a className="btn" href={portal}>
              Ir al portal oficial
            </a>
          </section>
          <section className="panel">
            <h2>Ejemplo de descripción</h2>
            <p>
              «La lámpara de la acera norte parpadea desde el lunes. Está frente a la entrada del parque, entre las
              calles A y B».
            </p>
            <p className="note">
              Usa referencias del espacio público. Omite domicilios, nombres y datos de contacto en la descripción.
            </p>
          </section>
          <ReadMore page={guides} label="Canales de otras ciudades" />
        </aside>
      </div>
    </>
  );
}
export function Methods() {
  return (
    <>
      <Header page={methods} tag="Cómo trabajamos" />
      <article className="prose">
        <p>
          {notice} El censo describe las manzanas que observó el INEGI. Las solicitudes cuentan trámites registrados por
          una fuente y las encuestas miden lo que percibe una muestra de personas. Los borradores de los vecinos
          permanecen privados.
        </p>
        <p>
          Puedes <a href="/datos">descargar los datos en CSV</a> con sus fuentes originales y revisar la cobertura antes
          de comparar.
        </p>
        <h2>Alumbrado, fugas y agua en pipas en 2024</h2>
        <p>
          El <a href="/servicios">mapa de alumbrado y agua</a> usa dos tablas del{" "}
          <a href={refs.government.url}>CNGMD 2025 del INEGI</a> para las 2,478 claves de su catálogo. El año de
          observación es 2024. En los archivos abiertos se mantienen los nombres de esa edición. Los límites
          simplificados corresponden al Marco Geoestadístico 2024 y pueden diferir de los de 2020.
        </p>
        <p>
          Para medir qué proporción de las lámparas estaba fuera de servicio, usamos los 2,209 inventarios de M2S7P1 con
          un total positivo e igual a la suma de las lámparas en funcionamiento y fuera de funcionamiento. El cálculo
          nacional divide 685,250 entre 9,576,339. Quedan fuera los inventarios con estado parcial o desconocido.
        </p>
        <p>
          Los trámites proceden de M2S2P1. Sumamos los totales informados de las claves 25 (alumbrado), 5 (fugas) y 4
          (pipas). Los tres coinciden con la{" "}
          <a href={refs.governmentResults.url}>gráfica 15, página 14 del reporte de resultados</a>. El número de
          gobiernos que declara ofrecer cada trámite en el archivo abierto supera por uno al de la tabla 1 del reporte.
          La cobertura que mostramos cuenta solo los gobiernos que informaron un total numérico.
        </p>
        <p>
          En el CSV, los campos numéricos vacíos conservan la ausencia de una cifra. El código del servicio o trámite
          indica si se ofreció (1), no se ofreció (2), no aplica (0), no se identificó (9), faltaron elementos para
          responder (97) o no hay información disponible (98). Un cero en las cantidades es un valor declarado.
        </p>
        <h2>Banquetas y servicios por municipio</h2>
        <p>
          El <a href="/entorno">mapa de entorno urbano</a> usa la tabla TI_MANZANA_EU del{" "}
          <a href="https://www.inegi.org.mx/programas/ccpv/2020/#Microdatos">Censo 2020 del INEGI</a>. La observación se
          hizo del 3 al 14 de febrero de 2020 y el INEGI publicó los microdatos el 26 de julio de 2021. El año se
          refiere al levantamiento.
        </p>
        <p>
          Miracalle comprobó que cada una de las 1,512,867 manzanas tuviera una clave única. Sumamos las observaciones
          de cada municipio de 2020, después las de cada entidad y finalmente las del país. Calculamos cada porcentaje
          sobre las manzanas con clasificación. Así cada manzana tiene el mismo peso.
        </p>
        <p>
          Para cada indicador, el código 1 significa que se observó en todas las vialidades de la manzana, el 2 en
          algunas y el 3 en ninguna. «En al menos una» suma los códigos 1 y 2. Dejamos fuera del denominador el 8,
          cuando no aplica por el tipo de límites de la manzana, y el 9, sin especificar. La ausencia de porcentaje
          indica que faltan datos.
        </p>
        <p>
          Las cifras corresponden a las manzanas del archivo de entorno urbano, en 4,908 localidades. La presencia de
          una rampa o una luminaria en 2020 no informa sobre su funcionamiento actual. El recubrimiento puede incluir
          pavimento o adoquín. Evita extrapolar los resultados a todas las calles, viviendas o personas.
        </p>
        <p>
          Los nombres vienen del ITER de 2020. Para el dibujo usamos el{" "}
          <a href="https://www.inegi.org.mx/app/biblioteca/ficha.html?upc=889463807469">
            Marco Geoestadístico del mismo censo
          </a>
          . Simplificamos los límites estadísticos y omitimos algunas islas solo en la imagen. Las divisiones pueden
          haber cambiado desde entonces.
        </p>
        <h2>Encuesta de 91 áreas urbanas</h2>
        <p>
          {sourceNote} La <a href={ensu}>Encuesta Nacional de Seguridad Pública Urbana</a> permite seleccionar varios
          problemas. Las áreas de estudio pueden abarcar parte de un municipio o varios. Los porcentajes no se suman ni
          se trasladan a una colonia.
        </p>
        <p>
          Cada intervalo refleja incertidumbre muestral. Ordenamos diez temas dentro de cada área por estimación
          puntual, sin declarar diferencias estadísticamente significativas. Conservamos la precisión del INEGI y
          excluimos de las comparaciones las estimaciones de precisión baja. Es el caso de la recolección de basura en
          San Nicolás de los Garza en septiembre de 2026.
        </p>
        <p>
          Para reproducir los cálculos, consulta los archivos de{" "}
          <a href="https://www.inegi.org.mx/contenidos/programas/ensu/tabulados/ensu_tabulados_basicos_septiembre_2026_estimacion_xlsx.zip">
            estimaciones
          </a>
          ,{" "}
          <a href="https://www.inegi.org.mx/contenidos/programas/ensu/tabulados/2026/ensu_tabulados_basicos_septiembre_2026_intervalos_xlsx.zip">
            intervalos
          </a>{" "}
          y{" "}
          <a href="https://www.inegi.org.mx/contenidos/programas/ensu/tabulados/2026/ensu_tabulados_basicos_septiembre_2026_coeficiente_xlsx.zip">
            coeficientes de variación
          </a>{" "}
          del INEGI. Aplican sus <a href="https://www.inegi.org.mx/inegi/terminos.html">términos de uso</a>.
        </p>
        <p>
          La <a href="/datos/ensu">serie de cinco trimestres</a> une cada zona por entidad, nombre y tema. Comprobamos
          la estimación contra los recuentos y asociamos cada intervalo al periodo que le corresponde. El total urbano
          es el que publicó el INEGI. Para interpretar un cambio se necesita considerar el diseño de la encuesta y la
          incertidumbre de la diferencia.
        </p>
        <h2>Cómo se ubican las zonas</h2>
        <p>
          En el <a href="/mapa/mexico">mapa nacional</a>, un punto ubica una localidad de referencia dentro del
          territorio estudiado. Usamos Gómez Palacio para La Laguna, San José del Cabo para Los Cabos y Zihuatanejo para
          Ixtapa-Zihuatanejo. Los límites del{" "}
          <a href="https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgee/">Marco Geoestadístico de INEGI, diciembre de 2025</a>{" "}
          se simplificaron para la pantalla.
        </p>
        <p>
          En CDMX elegimos un punto dentro de cada{" "}
          <a href="https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgem/09">alcaldía</a>. El{" "}
          <a href="/mapa">mapa por alcaldía</a> colorea el territorio de referencia. La estimación representa a personas
          de la zona urbana y no a cada calle del polígono. El color muestra un rango de valores, sin declarar que las
          diferencias sean significativas.
        </p>
        <h2 id="calor">Cómo leer el mapa de calor</h2>
        <p>
          En el <a href="/mapa">mapa de calles</a> puedes abrir una solicitud y consultar su fuente. Para CDMX se
          muestran 63,635 solicitudes de ocho servicios de 2022 en 889 colonias, tomadas del{" "}
          <a href={refs.archive.url}>archivo de la ADIP</a>. Para Chalco se muestran 999 solicitudes de alumbrado de 37
          comunidades del <a href={refs.chalcoLights.url}>registro municipal de 2025–2026</a>. Chalco publicó el periodo
          y el estado, sin fechas por trámite.
        </p>
        <p>
          Conservamos ubicaciones dentro del municipio o alcaldía de origen y grupos de al menos diez registros del
          mismo servicio por colonia o comunidad. Cada zona comparte un punto calculado con la mediana de las
          coordenadas y redondeado a una cuadrícula de unos 250 metros. Omitimos nombres de personas, folios y
          coordenadas individuales. Las filas con los mismos datos visibles se agrupan y muestran su cantidad.
        </p>
        <p>
          La intensidad representa cuántas solicitudes se concentran alrededor de esos puntos. Suavizamos los conteos a
          unos 320 metros y ajustamos la escala de color para cada filtro. El rojo de dos filtros puede representar
          cantidades distintas. Una solicitud cerrada no confirma una reparación y una zona sin color puede carecer de
          datos.
        </p>
        <p>
          Las calles y los límites provienen del{" "}
          <a href={streetSource}>Marco Geoestadístico del INEGI de diciembre de 2025</a>. Los nombres de localidades de{" "}
          <a href={localitySource("025")}>Chalco</a> y <a href={localitySource("106")}>Toluca</a> provienen del catálogo
          del INEGI. Los cruces sugeridos se calculan en el dispositivo. Revísalos antes de guardar.
        </p>
        <p>
          Los parques, cuerpos de agua y nombres de colonias en la zona central de CDMX provienen de{" "}
          <a href={osmSource}>© OpenStreetMap contributors</a>. Puedes descargar la{" "}
          <a href={osmDataset}>capa adaptada</a> bajo la{" "}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">licencia ODbL</a>.
        </p>
        <h2>Solicitudes históricas de CDMX</h2>
        <p>
          {archiveNote} Miracalle agrupó los registros del{" "}
          <a href={locatel}>archivo de la Agencia Digital de Innovación Pública de CDMX</a> por periodo y tema. Licencia{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
        </p>
        <p>
          Las 239,799 solicitudes con etiqueta de colonia publicable son un subconjunto de las 675,613 solicitudes de
          los ocho temas. No sumamos ambos cortes. La geografía se basa en las etiquetas de la fuente y en el{" "}
          <a href="https://www.inegi.org.mx/servicios/catalogounico/">catálogo del INEGI</a>.
        </p>
        <p>
          La <a href={serviceGrid.path}>cuadrícula por zonas de CDMX</a> es otra vista de las mismas solicitudes. Dentro
          de cada alcaldía agrupamos coordenadas a centésimas de grado para todo el periodo por servicio. Mostramos solo
          las celdas con diez solicitudes o más que concuerdan con los límites de referencia de INEGI. Los centros
          redondeados representan zonas.
        </p>
        <ReadMore page={compare} />
        <h2>Alumbrado en Chalco</h2>
        <p>
          El <a href="/mx/estado-de-mexico/chalco/alumbrado">mapa de luminarias de Chalco</a> usa una cuadrícula de 0.01
          grados y agrupa al menos diez reportes por zona. Mostramos por separado las filas sin ubicación, las que
          quedan fuera del límite y las que no alcanzan el mínimo.
        </p>
        <h2>Obra pública y lluvia</h2>
        <p>
          El análisis de <a href={toluca.path}>Toluca</a> distingue pagos reportados y estado actual. El de{" "}
          <a href={rain.path}>Monterrey</a> contrasta dos modelos meteorológicos con los avisos de baches y deja
          visibles los datos faltantes.
        </p>
        <h2>Qué revisamos en los reportes</h2>
        <p>
          {zones
            ? "Al publicar por zona, OpenAI revisa solo la categoría y el problema del catálogo. El formulario conserva la foto, las notas y el cruce escrito en tu dispositivo."
            : "Si el autor decide publicar, OpenAI revisa el texto y la foto para detectar datos personales, contenido dañino y manipulación."}{" "}
          Ante dudas, el reporte queda sin publicar. Esta revisión puede fallar y no acredita el hecho, la ubicación ni
          una respuesta oficial.
        </p>
        <p>
          Los antecedentes del catálogo se revisaron el 13 de diciembre de 2026. Para correcciones, consulta el{" "}
          <a href="/ayuda">centro de ayuda</a>.
        </p>
      </article>
    </>
  );
}
export function Info({ page }: { page: PageInfo }) {
  const isPrivacy = page === privacyPage;
  return (
    <>
      <Header page={page} tag={page === help ? "Soporte" : "Información de Miracalle"} lead={false} />
      <article className="prose">
        {page === help ? (
          <>
            <p className="lead">
              Para recibir ayuda con la app o los mapas, escribe a <a href={"mailto:" + email}>{email}</a>. Para
              solicitar un servicio municipal, consulta los <a href="/guias">canales oficiales</a>.
            </p>
            <h2>¿Cómo preparo un reporte?</h2>
            <p>
              Abre <a href="/#reportar">Reportar</a>, elige el problema y mueve el mapa hasta el cruce. Si el punto ya
              está en el lugar correcto, toca Usar este punto. Revisa la referencia. También puedes elegir la ciudad y
              escribir el cruce sin dar acceso a tu ubicación.{" "}
              {zones
                ? "La foto, las notas y la calle escrita son opcionales y privadas."
                : "Añade una descripción y, si quieres, una foto."}{" "}
              Toca Revisar para ver cómo quedó.
            </p>
            {publishing && (
              <>
                <h2>¿Cómo publico o retiro mi reporte?</h2>
                <p>
                  {zones
                    ? "Elige el problema concreto en la vista pública. Si marcaste un punto, verás el centro de una zona de 250 m. Sin punto, el reporte solo aparecerá en el directorio."
                    : "En la web, revisa la vista previa."}{" "}
                  Para publicar en <a href="/reportes">Miracalle</a>, confirma los tres permisos y toca Publicar. Si
                  prefieres mantenerlo privado, elige Guardar como borrador. La versión 1.0 de la app solo permite
                  guardar borradores.
                </p>
                <p>
                  Para retirarlo, ve a <a href="/#mis-reportes">Mis reportes</a> en el mismo dispositivo y navegador.
                  Abre la ficha y elige Más opciones y Retirar de Miracalle. Si perdiste acceso, envíanos el enlace por
                  correo.
                </p>
                <p>
                  Para denunciar una publicación, usa {zones ? "Avisar u ocultar" : "Avisar o bloquear al autor"} en su
                  ficha. Si ves datos personales, elige Datos personales para retirarla de inmediato.
                </p>
              </>
            )}
            <h2>¿Qué significa el color?</h2>
            <p>
              El <a href="/mapa">mapa de calor</a> muestra dónde se concentraron las solicitudes históricas. Toca{" "}
              {publishing ? "Archivo" : "Reportes"} y elige una zona para ver el estado registrado y el origen.{" "}
              {publishing && "En Miracalle verás los puntos aproximados de los reportes vecinales. "}
              <a href="/fuentes#calor">Consulta la cobertura y el método</a>.
            </p>
            <h2>¿Cómo leo los mapas del INEGI?</h2>
            <p>
              Selecciona el tema y la zona. En el Censo 2020, los porcentajes describen manzanas. En el mapa de 2024
              describen luminarias con inventario completo. En la ENSU, expresan lo que percibieron los adultos. Los
              mapas de reportes cuentan solicitudes registradas. Elige Copiar enlace a esta vista si quieres conservar
              la selección.
            </p>
            <ReadMore page={methods} />
            <h2>¿Puedo usar el mapa sin internet?</h2>
            <p>
              Abre <a href="/app">Instalar y guardar mapas</a> y toca Guardar mapas. Vuelve al mismo lugar para
              actualizar o eliminar la copia.
            </p>
            <h2>¿Cómo pido una corrección?</h2>
            <p>
              Indica la página, la fuente original y el periodo del dato. Puedes escribirnos por correo o{" "}
              <a href={correctionForm}>pedir una revisión en GitHub</a>. El formulario de GitHub es público. Omite
              folios, fotos, domicilios e información personal.
            </p>
            <h2>¿Dónde se guardan los borradores?</h2>
            <p>
              Abre <a href="/#mis-reportes">Mis reportes</a> en el navegador donde guardaste la copia o en la misma app.
              Si tu versión muestra Actividad, busca ahí. Puedes editar, copiar o compartir el texto y eliminar el
              borrador desde el menú de opciones. Las copias del navegador y de la app son independientes.
            </p>
            <h2>¿Llega al municipio?</h2>
            <p>No hay envío automático. Necesitas acudir al canal oficial y conservar su folio.</p>
            <ReadMore page={guides} />
          </>
        ) : (
          <>
            <p>Actualización del {zones ? "16" : "15"} de diciembre de 2026.</p>
            {isPrivacy && (
              <>
                {full && (
                  <>
                    <h2>Responsable del tratamiento</h2>
                    <p>
                      {publisher}
                      <br />
                      {address}
                    </p>
                    <p>
                      En la web puedes publicar con tu autorización. La versión 1.0 de la app solo guarda borradores
                      privados. Nunca publicamos un borrador de forma automática.
                    </p>
                  </>
                )}
                <p>
                  Para consultas sobre privacidad o el ejercicio de tus derechos, escribe a{" "}
                  <a href={"mailto:" + email}>{email}</a>.
                  {!publishing && " Los envíos de reportes no están habilitados."}
                </p>
                <h2>Navegación web</h2>
                <p>
                  El servidor recibe la dirección IP, la ruta solicitada y datos técnicos del navegador para entregar la
                  página y proteger el servicio. Este sitio no incorpora publicidad ni seguimiento de las zonas que
                  eliges en el comparador. Los enlaces externos se rigen por las políticas de cada sitio.
                </p>
                <h2>Mapas sin conexión</h2>
                <p>
                  Si decides <a href="/app">guardar mapas</a>, el navegador descarga páginas y recursos públicos en tu
                  dispositivo. La copia no contiene tus búsquedas ni tus selecciones. Puedes eliminarla en esa misma
                  página con Borrar copia o al borrar los datos del sitio.
                </p>
              </>
            )}
            {(isPrivacy ? sitePrivacy : siteTerms).map(([title, text]) => (
              <section key={title}>
                <h2>{title}</h2>
                <p>{text}</p>
              </section>
            ))}
            {isPrivacy && zones && (
              <p>
                <a href={dataPolicy}>Tratamiento de datos por OpenAI</a> ·{" "}
                <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Privacidad de Cloudflare Turnstile</a>
              </p>
            )}
            {isPrivacy && full && (
              <>
                <h2>Proveedores y respaldo</h2>
                <p>
                  Cloudflare aloja el sitio, procesa las imágenes y conserva las publicaciones en su infraestructura. El
                  procesamiento puede ocurrir fuera de México. Las copias de recuperación pueden conservarse hasta 30
                  días después de un retiro y no son públicas.
                </p>
                <p>
                  <a href={dataPolicy}>Tratamiento de datos por OpenAI</a> ·{" "}
                  <a href="https://www.cloudflare.com/es-es/privacypolicy/">Privacidad de Cloudflare</a>
                </p>
              </>
            )}
            <p>
              Consulta el <a href="/ayuda">centro de ayuda y contacto</a>.
            </p>
            <ReadMore page={isPrivacy ? termsPage : privacyPage} />
          </>
        )}
      </article>
    </>
  );
}
