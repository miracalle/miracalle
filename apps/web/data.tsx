import { byId, channels, locatel, ensu, counts, format } from "@miracalle/contracts/places.ts";
import history from "@miracalle/contracts/history.json";
import { archive, heat, suac, serviceGrid, compare, toluca, watch, rain, mx, cityInfo, guidePages } from "./site";
import { Header, Official, ReadMore } from "./components";
import { laterLocatel } from "./references";
import { Pavements, Archive, Rain } from "./explorers";

export function Locatel() {
  return (
    <>
      <Header page={archive} tag="Archivo · Ciudad de México" />
      <div className="facts">
        {Object.entries(counts).map(([topic, title]) => (
          <div key={topic}>
            <b>{format(history.months.filter((r) => r.topic === topic).reduce((n, r) => n + r.count, 0))}</b>
            {title}
          </div>
        ))}
      </div>
      <p className="callout">
        Una solicitud cuenta un trámite. Puede haber varias para la misma falla. El 45.76 % no tiene alcaldía. Los datos
        no indican cuántos problemas están resueltos ni cuáles persisten.
      </p>
      <div className="columns">
        <section>
          <h2>Solicitudes por mes</h2>
          <Archive />
        </section>
        <aside>
          <div className="panel mint">
            <h2>Explora por zona</h2>
            <p>Compara colonias en un mismo año o consulta los totales por alcaldía.</p>
            <div className="stack">
              <ReadMore page={serviceGrid} label="Mapa por zona" />
              <ReadMore page={heat} label="Mapa por alcaldía" />
              <ReadMore page={compare} label="Comparar colonias" />
            </div>
          </div>
          <section className="prose">
            <h2>¿Buscas tu folio?</h2>
            <p>
              Para consultar el estado de una solicitud, usa el <a href={suac.path}>portal SUAC de Locatel</a>.
            </p>
            <h2>Qué incluye el archivo</h2>
            <p>
              La Agencia Digital de Innovación Pública de CDMX creó la ficha <a href={locatel}>Solicitudes *0311</a> el
              5 de octubre de 2022. Miracalle seleccionó y agrupó ocho temas.{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
            </p>
            <p>
              La ficha indica un cierre al 20 de noviembre de 2022. El archivo enlazado contiene registros del 1 de
              junio de 2019 al 31 de diciembre de 2022. Conservamos el periodo observado.
            </p>
            <p>
              Consulta también las fichas de <a href={laterLocatel[0].url}>2023</a> y{" "}
              <a href={laterLocatel[1].url}>2024</a>. La ADIP advierte que las fechas del catálogo pueden reflejar la
              migración de agosto de 2026. La serie se cierra en 2022 porque aún no hemos podido verificar la cobertura
              de los archivos posteriores.
            </p>
            <p>
              Faltan del 19 al 25 de agosto de 2020. No se sustituyeron por ceros. El catálogo de temas cambió en
              noviembre de 2021, lo que puede afectar la comparación mensual.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}

export function Toluca() {
  const area = byId.get("toluca")!;
  return (
    <>
      <Header page={toluca} parents={[mx, cityInfo(area)]} tag="Estado de México · Obra pública" />
      <div className="columns">
        <div className="prose">
          <h2>Qué se pagó y qué falta comprobar</h2>
          <p>
            De 112 folios del informe definitivo de recursos federales transferidos, 66 describen pavimentaciones. Las
            33 construcciones y las 33 rehabilitaciones suman <b>$207,588,318.73 MXN</b> reportados. La meta conjunta
            fue de 231,263 m².
          </p>
          <p>
            El Ayuntamiento de Toluca declaró un avance físico del 100 % en estos tramos. No hemos verificado en calle
            su estado actual ni auditado los pagos. Es una selección del informe y no incluye todo el gasto municipal.
          </p>
          <p>
            En la <a href={ensu}>ENSU del INEGI de septiembre de 2026</a>, el 96.3 % de los adultos del{" "}
            <a href={area.path}>área urbana de Toluca</a> mencionó baches, con intervalo al 90 % de 93.7 a 99.0 %. La
            encuesta no identifica tramos ni evalúa esas obras.
          </p>
        </div>
        <aside>
          <Official contact={channels.toluca} />
          <ReadMore page={watch} />
          <ReadMore page={guidePages[0]} label="Cómo reportar un bache" />
        </aside>
      </div>
      <section className="block">
        <h2>Busca tu calle en la Gaceta</h2>
        <p>
          Fuente original del Ayuntamiento de Toluca,{" "}
          <a href="https://www2.toluca.gob.mx/wp-content/uploads/2025/10/29-2025-Gaceta-18-08-2025.pdf#page=16">
            Gaceta Municipal Semanal 29/2025
          </a>{" "}
          del 18 de agosto de 2025, páginas 16 a 23. Cada folio enlaza a la página correspondiente.
        </p>
        <Pavements />
      </section>
    </>
  );
}

export function Monterrey() {
  return (
    <>
      <Header page={rain} tag="Análisis · Nuevo León" />
      <div className="prose">
        <h2>Septiembre fue el mes más lluvioso. Mayo tuvo más avisos.</h2>
        <p>
          En mayo hubo 461 avisos y en septiembre, 316. Las estimaciones de lluvia de septiembre van de 138 a 219 mm
          según el modelo. En estos nueve meses, el volumen de lluvia y el promedio de avisos diarios no siguieron un
          patrón claro.
        </p>
        <p>
          Comparamos la lluvia acumulada con los avisos por día para ajustar la duración de cada mes. Si desplazamos un
          mes la lluvia, la relación cambia de signo. Son muy pocos meses para concluir que la lluvia causa o evita un
          daño.
        </p>
      </div>
      <Rain />
      <div className="columns">
        <div className="prose">
          <h2>Cómo se hizo</h2>
          <p>
            Victoria Félix publicó en{" "}
            <a href="https://www.rtvnews.com/pdf/1910/42234500.pdf#page=10">Milenio del 22 de octubre de 2019</a> el
            desglose de Civix. Sumamos 2,883 avisos de enero a septiembre. Excluimos octubre por estar incompleto y no
            asignamos a ningún mes 111 avisos de diferencia con el total actualizado. No contamos con la base original
            de Civix.
          </p>
          <p>
            Calculamos la precipitación mensual en cinco puntos del área metropolitana y promediamos sus totales. Cuatro
            puntos comparten una celda de ERA5. Son estimaciones meteorológicas, no mediciones de cinco estaciones
            independientes.
          </p>
          <p>
            Datos de ECMWF IFS y ERA5 mediante{" "}
            <a href="https://open-meteo.com/en/docs/historical-weather-api">Open-Meteo</a>.{" "}
            <a href="https://archive-api.open-meteo.com/v1/archive?latitude=25.67,25.75,25.68,25.65,25.75&longitude=-100.31,-100.30,-100.21,-100.40,-100.20&start_date=2019-01-01&end_date=2019-09-30&daily=precipitation_sum&models=era5,ecmwf_ifs&timezone=America%2FMonterrey">
              Ver consulta original
            </a>
            . Cálculos de Miracalle, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
          </p>
        </div>
        <aside>
          <Official contact={channels.monterrey} />
          <a className="arrow" href={byId.get("monterrey")!.path}>
            Servicios en Monterrey
          </a>
        </aside>
      </div>
    </>
  );
}
