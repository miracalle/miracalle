import toluca from "../../packages/data/toluca/contracts.json";
import transfers from "../../packages/data/metepec/transfers.json";
import {articles,contractNames,tones,type Article,type Bar} from "./articles";
import {newsroom,desks,help,articlePath,type PageInfo} from "./site";
import {others,towns,record,type TownContract} from "./towns";
import {Header,ReadMore} from "./components";

type Contract={id:string;amount:number;start:string|null;end:string;signed:string|null;extended:string|null;url:string;note:string;tax?:boolean};
const format=(iso:string,style:Intl.DateTimeFormatOptions)=>new Date(iso+"T12:00:00Z").toLocaleDateString("es-MX",{...style,timeZone:"UTC"});
export const day=(iso:string)=>format(iso,{dateStyle:"long"});
const short=(iso:string)=>format(iso,{day:"numeric",month:"short",year:"numeric"});
export const pesos=(n:number)=>n.toLocaleString("es-MX",{style:"currency",currency:"MXN"});
const procedure=(text:string)=>text.startsWith("LICITACIÓN")?"Licitación pública":text.startsWith("INVITACIÓN")?"Invitación a cuando menos tres":"Adjudicación directa";
export const ways={licitacion:"Licitación pública",invitacion:"Invitación a cuando menos tres",directa:"Adjudicación directa"};
const days=(iso:string)=>Date.parse(iso)/864e5;
const buyers:Record<string,string>={ayuntamiento:"Ayuntamiento de Toluca",agua:"Agua y Saneamiento de Toluca"};
const national=(c:TownContract,buyer:string):Contract=>({...c,url:record(c),note:`${ways[c.way]} de ${buyer}${c.award?", adjudicada el "+day(c.award):""}.`});
const files=new Map<string,Contract>([
  ...others.map(c=>national(c,c.buyer)),
  ...towns.flatMap(t=>t.contracts.map(c=>national(c,"Ayuntamiento de "+t.name))),
  ...toluca.contracts.map(c=>({...c,note:`${c.supplier}. ${procedure(c.procedure)} de ${buyers[c.buyer]}, adjudicada el ${day(c.award)}. Contrato ${c.number}.`})),
  ...transfers.contracts.map(c=>({...c,start:null,signed:c.award,extended:null,tax:true,note:`${c.supplier}. ${procedure(c.procedure)} de Ayuntamiento de Metepec, firmada el ${day(c.award)}. Contrato ${c.number}.`})),
].map(c=>[c.id,c]));

export function Bars({items}:{items:Bar[]}){
  const top=Math.max(...items.map(i=>i.value));
  return <>{items.map((item,i)=><div key={i}>
    {item.url?<a href={item.url}>{item.label}</a>:item.label} · <b>{item.display}</b>
    {item.detail&&<div className="note">{item.detail}</div>}
    <div className="bar" aria-hidden="true"><span style={{width:100*item.value/top+"%"}}/></div>
  </div>)}</>;
}
function Timeline({rows}:{rows:Contract[]}){
  const from=Math.min(...rows.map(c=>days(c.start!)));
  const to=Math.max(...rows.flatMap(c=>[c.end,c.extended,c.signed].filter(d=>d!==null).map(days)))+1;
  const at=(day:number)=>100*(day-from)/(to-from)+"%";
  const span=(start:number,end:number)=>({left:at(start),width:100*(end-start)/(to-from)+"%"});
  const months:string[]=[];
  for(const d=new Date(from*864e5);;){
    d.setUTCMonth(d.getUTCMonth()+1,1);
    if(d.getTime()/864e5>=to-6)break;
    months.push(d.toISOString().slice(0,10));
  }
  const step=Math.ceil(months.length/5);
  return <div className="timeline">
    <div className="timeline-key note"><span><i className="plan"/>Plazo original</span><span><i className="extra"/>Ampliación</span><span><i className="sign"/>Firma registrada</span></div>
    <div className="timeline-axis note" aria-hidden="true">{months.filter((_,i)=>i%step===0).map(m=><span key={m} style={{left:at(days(m))}}>{format(m,{month:"short"})}</span>)}</div>
    {rows.map(c=>{
      const start=days(c.start!),end=days(c.end)+1;
      return <div key={c.id}>
        <b>{contractNames[c.id]}</b>
        <div className="note">{short(c.start!)} a {short(c.end)} · {end-start} días{c.extended&&" · ampliado al "+short(c.extended)} · {c.signed?"firma del "+short(c.signed):"sin fecha de firma"}</div>
        <div className="track" aria-hidden="true">
          <span className="plan" style={span(start,end)}/>
          {c.extended&&<span className="extra" style={span(end,days(c.extended)+1)}/>}
          {c.signed&&<span className="sign" style={{left:at(days(c.signed))}}/>}
        </div>
      </div>;
    })}
  </div>;
}
function Chart({article,rows}:{article:Article;rows:Contract[]}){
  const {chart}=article;
  return <figure className="panel"><figcaption>{chart.title}</figcaption>
    {"items" in chart?<Bars items={chart.items}/>:chart.type==="plazos"?<Timeline rows={chart.contracts?rows.filter(c=>chart.contracts!.includes(c.id)):rows}/>:
      <Bars items={rows.map(c=>({label:contractNames[c.id],value:c.amount,display:pesos(c.amount)}))}/>}
  </figure>;
}
export function Teaser({article}:{article:Article}){
  return <a className="teaser" href={articlePath(article)}>
    <span className="teaser-mark" style={{background:tones[article.topic]}}>{article.mark}</span>
    <span className="eyebrow">{article.topic}</span>
    <h3>{article.headline}</h3>
  </a>;
}
export function Report({page}:{page:PageInfo}){
  const article=articles.find(a=>articlePath(a)===page.path)!;
  const shelf=articles.filter(a=>a.desk===article.desk);
  const index=shelf.indexOf(article);
  const desk=desks[article.desk];
  const rows=article.contracts.map(id=>files.get(id)!);
  const signed=(article.pending??[]).map(id=>files.get(id)!).filter(c=>c.signed);
  const [first,...rest]=article.sections;
  return <>
    <Header page={page} parents={desk===newsroom?[newsroom]:[newsroom,desk]} tag={article.topic} title={article.headline} lead={article.lede}/>
    <p className="note byline">Miracalle · <time dateTime={article.date}>{day(article.date)}</time></p>
    {signed.length>0&&<p className="update"><b>Actualización.</b> Compras MX ya registra la firma de {signed.map(c=>contractNames[c.id]+" ("+short(c.signed!)+")").join(", ")}.</p>}
    <div className="facts figures">{article.figures.map(f=><div key={f.label}><b>{f.value}</b>{f.label}</div>)}</div>
    <div className="columns">
      <div className="prose">
        <Section {...first}/>
        <Chart article={article} rows={rows}/>
        {rest.map(section=><Section key={section.title} {...section}/>)}
        {article.evidence&&<details className="case-files evidence" open={article.evidence.length<=5}><summary>{article.evidence.length===1?"El documento":`Los ${article.evidence.length} fragmentos de los documentos`}</summary>
          <ul>{article.evidence.map(e=><li key={e.page+e.text}>{e.table?<p>{e.text}</p>:<blockquote>«{e.text}»</blockquote>}
            <a className="note" href={e.url+"#page="+e.page}>{article.sources.find(s=>s.url===e.url)!.label}, página {e.page}</a></li>)}</ul>
        </details>}
        {rows.length>0&&<details className="case-files" open={rows.length<=5}><summary>{rows.length===1?"El expediente":`Los ${rows.length} expedientes`}</summary>
          <ul>{rows.map(c=><li key={c.id}><a href={c.url}>{contractNames[c.id]}</a> · <b>{pesos(c.amount)}</b>
            <div className="note">{c.note}</div></li>)}</ul>
          <p className="note">Importes {rows[0].tax?"con":"sin"} IVA.</p>
        </details>}
      </div>
      <aside className="story-side">
        <section className="questions"><h2>Lo que falta responder</h2><ul>{article.questions.map(q=><li key={q}>{q}</li>)}</ul></section>
        <section><h2>Lo que no sabemos</h2><p>{article.caveat}</p>
          <p>Esta nota se basa en registros públicos. No hemos pedido la versión de las autoridades ni de las empresas.</p>
          <ReadMore page={help} label="Aclarar o corregir"/></section>
        <section><h2>Fuentes</h2><ul>
          {rows.length>0&&!rows[0].tax&&<li><a href={toluca.source}>Compras MX: datos abiertos de contratos</a></li>}
          {article.sources.map(s=><li key={s.url}><a href={s.url}>{s.label}</a></li>)}</ul></section>
      </aside>
    </div>
    <section className="block"><h2>Más investigaciones</h2>
      <div className="three">{[1,2,3].map(n=>shelf[(index+n)%shelf.length]).map(a=><Teaser key={a.slug} article={a}/>)}</div>
      <p className="note"><a href={desk.path}>Ver todas</a></p>
    </section>
  </>;
}
function Section({title,text}:Article["sections"][number]){
  return <><h2>{title}</h2>{text.map(t=><p key={t}>{t}</p>)}</>;
}
