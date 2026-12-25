import news from "../../packages/data/toluca/news.json";
import {watch,toluca} from "./site";
import {Header,ReadMore} from "./components";

type Item={label:string;value:number;display:string;detail?:string;url?:string};
type Story={id:string;date:string;kind:string;title:string;text:string[];chart:string;items:Item[];links:{label:string;url:string}[];source:string};
const stories:Story[]=news;
const kinds:Record<string,string>={cabildo:"Cabildo",contratos:"Contratos",pregunta:"Pregunta abierta"};
const day=(iso:string)=>new Date(iso+"T12:00:00Z").toLocaleDateString("es-MX",{dateStyle:"long",timeZone:"UTC"});
const contracts=stories.filter(s=>s.kind==="contratos").flatMap(s=>s.items);
const total=contracts.reduce((n,c)=>n+c.value,0)/1e6;

function Bars({items}:{items:Item[]}){
  const top=Math.max(...items.map(i=>i.value));
  return <>{items.map((item,i)=><div key={i}>
    {item.url?<a href={item.url}>{item.label}</a>:item.label} · <b>{item.display}</b>
    {item.detail&&<div className="note">{item.detail}</div>}
    <div className="bar" aria-hidden="true"><span style={{width:100*item.value/top+"%"}}/></div>
  </div>)}</>;
}
export function Watch(){
  return <>
    <Header page={watch} tag="Estado de México · Toluca"/>
    <div className="facts">
      <div><b>{contracts.length}</b>contratos en Compras MX</div>
      <div><b>${total.toFixed(1)} M</b>adjudicados en pesos</div>
      <div><b>{stories.filter(s=>s.kind==="cabildo").length}</b>sesiones de Cabildo</div>
    </div>
    <div className="columns">
      <div className="publication-list">
        {stories.map(story=><article key={story.id} id={story.id}>
          <time dateTime={story.date}>{day(story.date)} · {kinds[story.kind]}</time>
          <h2>{story.title}</h2>
          {story.text.map(t=><p key={t}>{t}</p>)}
          {story.items.length>0&&<details><summary>{story.chart} ({story.items.length})</summary><Bars items={story.items}/></details>}
          {story.links.length>0&&<details><summary>Votaciones en la grabación ({story.links.length})</summary>
            <ul>{story.links.map(l=><li key={l.url}><a href={l.url}>{l.label}</a></li>)}</ul></details>}
          <a href={story.source}>{story.kind==="cabildo"?"Ver la grabación oficial":"Consultar Compras MX"}</a>
        </article>)}
      </div>
      <aside><ReadMore page={toluca}/></aside>
    </div>
  </>;
}
