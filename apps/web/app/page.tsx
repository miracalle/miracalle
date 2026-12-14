import {featured,ensu} from "@miracalle/contracts/places.ts";
import {UrbanPreview} from "@/urban-preview";
import {environment,services,home,app,catalog,series,metadata,mx,compare,archive,rain,toluca,guides,guidePages} from "@/site";
import {CityCard,ReadMore,Structured} from "@/components";
import {Search} from "@/search";
import {MapPanel} from "@/map";
import {heat,national,chalco,serviceGrid} from "@/site";
import {Sources} from "@/references";
import Icon from "@/icon";

export const generateMetadata=()=>metadata(home);
export default function Home(){
  return <>
    <Structured page={home}/>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow"><i/>México · 32 entidades</span>
        <h1>Tu calle <em>cuenta<span>.</span></em></h1>
        <p>Compara los servicios de tu zona y descubre dónde reportar baches, fugas de agua o fallas de alumbrado.</p>
        <Search/>
        <div className="shortcuts"><span>Explora</span>{featured.map(a=><a key={a.id} href={a.path}>{a.name}</a>)}</div>
      </div>
      <picture>
        <source type="image/avif" srcSet="/previews/calle-480.avif 480w, /previews/calle-800.avif 800w, /previews/calle-1280.avif 1280w, /previews/calle-1672.avif 1672w" sizes="(max-width: 845px) 92vw, (max-width: 1170px) 68vw, 800px"/>
        <img className="cover" src="/calle.webp" width="1672" height="941" fetchPriority="high" alt="Ilustración de una calle mexicana con una tienda, un cruce peatonal y una jacaranda"/>
      </picture>
    </section>
    <section className="block census-intro">
      <div>
        <div className="eyebrow">Mapa municipal · Censo 2020</div>
        <h2>¿Dónde hay banquetas?</h2>
        <p>En México, el <b>37.22 %</b> de las manzanas con datos tenía banqueta en todas sus vialidades en 2020. Explora el alumbrado, las rampas y cinco indicadores más.</p>
        <div className="stack">
          <a href={environment.path} className="btn">Buscar mi municipio <Icon name="arrow" size={18}/></a>
          <ReadMore page={services} label="Alumbrado, fugas y pipas de 2024"/>
        </div>
      </div>
      <a href={environment.path} aria-label="Explorar el mapa de banquetas por estado">
        <UrbanPreview/>
        <span>Mayor cobertura en azul oscuro · INEGI, febrero de 2020</span>
      </a>
    </section>
    <section className="block map-block">
      <div className="eyebrow">Mapa interactivo · Ciudad de México</div>
      <div className="split heading"><h2>Tu ciudad, alcaldía por alcaldía</h2><ReadMore page={heat} label="Ver mapa y tabla"/></div>
      <p>Elige un tema y toca una zona para consultar sus cifras.</p>
      <MapPanel/>
      <div className="links"><ReadMore page={serviceGrid} label="Reportes por zona de CDMX"/><ReadMore page={national} label="Mapa nacional de 91 zonas"/><ReadMore page={chalco} label="Mapa de alumbrado en Chalco"/><ReadMore page={app} label="Guardar mapas sin conexión"/></div>
    </section>
    <section className="block">
      <div className="split heading"><h2>¿Qué preocupa en cada ciudad?</h2><ReadMore page={mx} label="Ver todas las ciudades"/></div>
      <p>El problema más mencionado por adultos entre diez temas de servicios.</p>
      <div className="three cities">{featured.map((a,i)=><CityCard key={a.id} area={a} index={i}/>)}</div>
      <p className="note"><a href={ensu}>INEGI · ENSU de septiembre de 2026</a>. La encuesta mide percepciones. Consulta los intervalos en cada ficha.</p>
    </section>
    <section className="banner"><div><div className="eyebrow">Antes de mudarte</div><h2>Dos zonas, tus prioridades</h2>
      <p>Compara áreas urbanas o consulta solicitudes históricas de dos colonias de CDMX. Elige qué comprobar en tu próxima visita.</p></div>
      <a className="btn" href={compare.path}><Icon name="compare"/>Comparar zonas</a></section>
    <section className="block">
      <div className="split heading"><h2>¿Dónde lo reporto?</h2><ReadMore page={guides} label="Ver todas las guías"/></div>
      <div className="three">{guidePages.map((page,i)=><a className="story" key={page.path} href={page.path}>
        <span className="symbol"><Icon name={i===0?"report":i===1?"water":"light"} size={28}/></span>
        <h3>{["Baches en la calle","Fugas de agua","Alumbrado público"][i]}</h3><p>{page.description}</p>
        <span className="arrow">Leer guía <Icon name="arrow" size={18}/></span></a>)}</div>
    </section>
    <section className="block"><div className="split heading"><h2>La calle en datos</h2><ReadMore page={catalog} label="Descargar datos en CSV"/></div>
      {[services,series,chalco,toluca,archive,rain].map((page,i)=><a className="index-row" href={page.path} key={page.path}>
        <span className="eyebrow">{["Municipios","México","Chalco","Toluca","Ciudad de México","Monterrey"][i]}</span><h3>{page.title}</h3><Icon name="arrow"/></a>)}
    </section>
    <Sources page={home}/>
  </>;
}
