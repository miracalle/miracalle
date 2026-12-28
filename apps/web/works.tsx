import data from "@miracalle/contracts/chalco.json";
import refs from "@miracalle/contracts/references.json";
import { chalco, guidePages, mx } from "./site";
import { Header, ReadMore } from "./components";
import { Lights } from "./chalco";

export function Chalco() {
  return (
    <>
      <Header
        page={chalco}
        parents={[mx]}
        tag="Estado de México · Registros de 2025 y 2026"
        lead={
          <>
            La Dirección de Servicios Públicos de Chalco publicó <b>1,204 reportes de reparación de luminarias</b>. El
            mapa reúne 1,001 en 40 zonas con diez o más solicitudes. Un mismo poste pudo generar varios reportes.
          </>
        }
      />
      <Lights />
      <p className="note">
        Fuente municipal · <a href={refs.chalcoLights.url}>Reporte para reparación de Luminarias</a>, actualizado el 2
        de junio de 2026. Los espacios sin color no equivalen a cero solicitudes. Los tonos más oscuros indican más
        reportes en el archivo, sin ajustar por población o número de luminarias.
      </p>
      <div className="columns">
        <div className="prose">
          <h2>Por qué faltan 203 reportes en el mapa</h2>
          <p>
            De los 1,204 registros, 41 carecen de coordenadas y 18 quedan fuera del{" "}
            <a href={data.source}>límite municipal del INEGI</a>. De los 1,145 restantes, 144 pertenecen a celdas que
            reúnen menos de diez solicitudes y se excluyen para no señalar ubicaciones individuales.
          </p>
          <p>
            Miracalle redondeó las coordenadas a centésimas de grado, cerca de 1.05 por 1.11 km. Las celdas se recortan
            en el límite municipal. Las etiquetas se asignan según la{" "}
            <a href={data.localities}>localidad urbana del INEGI</a> más cercana al centro. No corresponden a límites
            oficiales de colonia.
          </p>
          <h2>Qué quiere decir “finalizado”</h2>
          <p>
            El municipio marcó 1,100 registros como finalizados y 101 en proceso. Del resto, uno figura cerrado, uno en
            espera de respuesta y otro sin estatus. Una etiqueta administrativa no confirma que hoy funcione la lámpara.
            La ficha indica 2025–2026 y el archivo de alumbrado no incluye la fecha individual de alta.
          </p>
        </div>
        <aside>
          <article className="panel peach">
            <div className="eyebrow">Obras públicas · Chalco</div>
            <h2>75 reportes de bacheo</h2>
            <p>
              El <a href={refs.chalcoRoads.url}>archivo de bacheo</a> contiene 59 altas en 2025 y 16 en 2026, hasta el 1
              de junio. La dirección municipal clasificó 46 como finalizadas, 28 nuevas y una en proceso.
            </p>
            <p>
              Seis no tienen coordenadas y una cae fuera de Chalco. Ninguna celda alcanza diez reportes, por lo que
              mostramos solo el total municipal.
            </p>
            <ReadMore page={guidePages[0]} label="Qué anotar si ves un bache" />
          </article>
          <article className="panel">
            <h2>¿Una lámpara sin luz?</h2>
            <p>
              Identifica el cruce y el poste desde una distancia segura. Verifica con el municipio cuál es el canal de
              atención vigente.
            </p>
            <ReadMore page={guidePages[2]} label="Guía de alumbrado" />
          </article>
        </aside>
      </div>
    </>
  );
}
