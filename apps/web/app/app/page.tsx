import {app,metadata,services,environment,compareTowns,serviceGrid,national,series,compare,heat,chalco,guides} from "@/site";
import {Header,ReadMore} from "@/components";
import {Offline} from "@/offline";
import {Sources} from "@/references";

export const generateMetadata=()=>metadata(app);
export default function AppPage(){
  return <>
    <Header page={app} tag="Miracalle en tu celular" title="Reporta desde tu celular" lead="Marca el punto en el mapa, agrega una foto si quieres y guarda tu borrador sin abrir una cuenta."/>
    <div className="app-layout">
      <div className="prose">
        <a className="btn" href="/#reportar">Preparar reporte</a>
        <h2>Agrega la versión web a Inicio</h2>
        <h3>iPhone</h3>
        <p>En Safari, abre <b>Compartir</b> y toca <b>Agregar a Inicio</b>. Activa <b>Abrir como app web</b> si aparece y toca <b>Agregar</b>.</p>
        <h3>Android</h3>
        <p>En Chrome, abre el menú de tres puntos. Elige <b>Instalar y crear acceso directo</b> o <b>Agregar a la pantalla principal</b> y confirma la instalación.</p>
        <p>Para llevar los mapas, abre Miracalle desde el ícono nuevo, vuelve a esta página y guarda la copia. El navegador y la versión de Inicio pueden guardar copias separadas.</p>
        <Offline/>
      </div>
      <aside>
        <div className="app-shots">
          <img src="/previews/calor.webp" width="572" height="1243" alt="Mapa de calor de solicitudes de Locatel en CDMX con el botón Reportar"/>
          <img src="/previews/reportar.webp" width="572" height="1243" alt="Nuevo reporte de alumbrado con un punto sobre el cruce de Mérida y Tabasco"/>
        </div>
        <h2>La app para iPhone y Android</h2>
        <p>Vista previa de la actualización en pruebas. Por ahora, tus fotos y borradores se quedan en tu dispositivo. Para obtener un folio, usa el canal oficial de tu ciudad.</p>
        <a href="/privacidad">Privacidad y uso de datos</a>
      </aside>
    </div>
    <section className="block"><h2>Qué incluye la copia</h2>
      <div className="stack">{[services,environment,serviceGrid,heat,national,series,chalco,compare,compareTowns,guides].map(item=><ReadMore page={item} key={item.path}/>)}</div>
    </section>
    <Sources page={app}/>
  </>;
}
