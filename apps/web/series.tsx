import { labels, percent } from "@miracalle/contracts/places.ts";
import { estimate, periods, shortName } from "@miracalle/contracts/surveys.ts";
import { catalog, series, national, methods } from "./site";
import { Header, ReadMore } from "./components";
import { Trends } from "./trends";

export function SurveySeries() {
  return (
    <>
      <Header page={series} parents={[catalog]} tag="INEGI · ENSU 2025–2026" />
      <Trends />
      <h2>Diez servicios en las zonas encuestadas</h2>
      <p>
        En septiembre de 2026, el 83.1 % de las personas adultas de estas áreas mencionó los baches como problema. El
        61.2 % señaló fallas y fugas de agua. Cada persona pudo indicar más de un tema.
      </p>
      <div className="table-wrap">
        <table>
          <caption>Porcentaje de adultos en el conjunto de áreas urbanas · INEGI, ENSU</caption>
          <thead>
            <tr>
              <th>Servicio</th>
              {periods.map((p) => (
                <th key={p}>{shortName(p)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((label, topic) => (
              <tr key={topic}>
                <th scope="row">{label}</th>
                {periods.map((p) => (
                  <td key={p}>{percent(estimate(undefined, topic, p).value)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="prose">
        <h2>Qué podemos comparar</h2>
        <p>
          La encuesta recoge percepciones en zonas urbanas. Una variación puede reflejar cambios en las respuestas o en
          las personas entrevistadas. El porcentaje no indica cuántos baches hay ni qué calles se repararon.
        </p>
        <p>
          Usamos el cuadro 9.5 de cada trimestre y conservamos su estimación del conjunto de áreas. Así se respeta el
          peso de cada población. Las filas de precisión baja se identifican en el archivo descargable y se omiten en la
          gráfica.
        </p>
        <p>
          En marzo de 2026, para los baches de Ciudad Obregón, el INEGI marcó un intervalo asimétrico. Respetamos su
          límite superior de 100 %.
        </p>
      </section>
      <div className="links">
        <ReadMore page={national} />
        <ReadMore page={methods} />
      </div>
    </>
  );
}
