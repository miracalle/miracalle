import { catalog, compare, compareTowns, environment, metadata } from "@/site";
import { Header, ReadMore } from "@/components";
import { Sources } from "@/references";
import { MunicipalComparison } from "@/municipal-comparison";

export const generateMetadata = () => metadata(compareTowns);
export default function CompareMunicipalities() {
  return (
    <>
      <Header
        page={compareTowns}
        tag="INEGI · Febrero de 2020"
        parents={[compare]}
        title="Dos municipios, ocho indicadores"
        lead="Compara la presencia de banquetas, rampas, alumbrado y otros servicios en las manzanas observadas por el INEGI. Puedes elegir municipios de estados distintos."
      />
      <MunicipalComparison />
      <section className="prose">
        <h2>Qué significa una diferencia</h2>
        <p>
          El porcentaje tiene en cuenta las manzanas clasificadas en cada municipio. Un municipio con pocas manzanas
          puede cambiar mucho de porcentaje con una sola observación. Consulta los conteos antes de interpretar el
          resultado.
        </p>
        <p>
          El{" "}
          <a href="https://www.inegi.org.mx/programas/ccpv/2020/#Microdatos">
            INEGI publicó los microdatos de entorno urbano el 26 de julio de 2021
          </a>
          . Miracalle agrupó las manzanas con las claves municipales del Censo 2020 y excluyó los casos sin especificar
          y aquellos en que no aplica. Las condiciones actuales pueden diferir.
        </p>
        <div className="stack">
          <ReadMore page={environment} />
          <ReadMore page={catalog} />
          <ReadMore page={compare} />
        </div>
      </section>
      <Sources page={compareTowns} />
    </>
  );
}
