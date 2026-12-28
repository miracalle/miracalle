import {
  osmDataset,
  osmSource,
  streetSource,
  recordCount,
  district,
  type Atlas,
  type Mode,
} from "@miracalle/contracts/streets.ts";
import refs from "@miracalle/contracts/references.json" with { type: "json" };

import { format } from "@miracalle/contracts/places.ts";
import { CityView } from "./city-view";
import requests from "@miracalle/contracts/cartography/requests.json" with { type: "json" };

const { zones } = requests as unknown as Atlas;
const counts = zones.map((zone) => ({ zone, n: recordCount(zone, "all") }));
const total = counts.reduce((n, row) => n + row.n, 0);
const most = counts
  .filter((row) => row.zone.code.startsWith("09"))
  .sort((a, b) => b.n - a.n)
  .slice(0, 6);
export function MapExplorer({ title, defaultMode }: { title?: string; defaultMode?: Mode }) {
  return (
    <>
      <CityView title={title} defaultMode={defaultMode}>
        <div className="report-results initial-requests">
          <div className="section-name">
            <h2>Solicitudes por colonia</h2>
            <a href={refs.archive.url}>Locatel · 2022</a>
          </div>
          <ul>
            {most.map(({ zone, n }) => (
              <li key={zone.name + zone.code}>
                <span>
                  {zone.name} · {district(zone.code)}
                </span>
                <b>{format(n)}</b>
              </li>
            ))}
          </ul>
          <a href="/mapa/cdmx/solicitudes">Consultar el archivo de CDMX</a>
        </div>
      </CityView>
      <MapCredits />
    </>
  );
}

function MapCredits() {
  return (
    <details className="map-credits">
      <summary>Fuentes y cobertura del mapa de calor</summary>
      <p>
        <a href={refs.archive.url}>ADIP · Solicitudes *0311</a> de 2022 en CDMX. Se incluyen ocho servicios y únicamente
        grupos de al menos diez solicitudes por colonia y servicio con ubicación dentro de su alcaldía.{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.{" "}
        <a href="/mapa/cdmx/solicitudes">Archivo de 2019 a 2022</a>.
      </p>
      <p>
        <a href={refs.chalcoLights.url}>Alumbrado en Chalco</a> de 2025 a 2026. El municipio no incluye fechas
        individuales. Se muestran comunidades con al menos diez registros ubicables.
      </p>
      <p>
        El mapa reúne {format(total)} solicitudes. Miracalle agrupa los registros en un punto aproximado por colonia o
        comunidad, redondeado a una cuadrícula de 250 metros. Las solicitudes con los mismos datos se muestran juntas.
        El color representa la concentración de solicitudes para el tema seleccionado. Varias solicitudes pueden
        referirse al mismo problema. Los cierres administrativos no confirman reparaciones.
      </p>
      <p>
        Calles, localidades y límites adaptados del{" "}
        <a href={streetSource}>INEGI, Marco Geoestadístico, diciembre de 2025</a>. Parques, agua y nombres de colonias
        del centro de CDMX de <a href={osmSource}>© OpenStreetMap contributors</a>, extracto de{" "}
        <a href="https://download.bbbike.org/osm/bbbike/MexicoCity/">BBBike</a>.{" "}
        <a href={osmDataset}>Datos derivados</a> bajo <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>.
      </p>
    </details>
  );
}
