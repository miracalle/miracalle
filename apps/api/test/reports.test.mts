import {test, afterEach, beforeEach} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import sharp from "sharp";
import {handle} from "../src/http.ts";
import {Store} from "../src/store.ts";
import {hash} from "../src/inputs.ts";
import type {Receipt,PublicCase} from "@miracalle/contracts/reports.ts";
import {verdict} from "../src/decisions.ts";

const token="c".repeat(64), other="d".repeat(64), admin="a".repeat(64);
const answers=["civic","private","harm","manipulation","searchable"].map((name,i)=>({name,type:"predicate",probability:i===0 || i===4?0.999:0.001}));
const report = {id:randomUUID(),topic:"bache",area:"toluca",street:"Calle Ejemplo y Avenida Prueba",summary:"Se observa un bache en el carril lateral junto al cruce.",observed:"2026-01-01",publish:true,terms:true,ai:true};
const req = (path:string,method="GET",body?:unknown,key=token)=>handle(new Request("https://localhost/v1/"+path,{
  method,headers:{"Content-Type":"application/json",...(key?{authorization:"Bearer "+key}:{})},
  body:body===undefined?undefined:JSON.stringify(body)
}),store);
const web = (path:string)=>handle(new Request("https://miracalle.mx"+path),store);
const send = (item:object=report,key=token)=>req("reportes","POST",item,key);
const receipt=async(response:Promise<Response>)=>await (await response).json() as Receipt;
const savedFetch=globalThis.fetch;
const allow=async()=>Response.json({answers});
let store:Store;

beforeEach(()=>{
  Object.assign(process.env,{MIRACALLE_ADMIN_TOKEN:admin,MIRACALLE_REPORTS:"enabled",MIRACALLE_PUBLISHER:"Prueba",MIRACALLE_ADDRESS:"Ficticia",MIRACALLE_DB:"/tmp/unused",OPENAI_API_KEY:"synthetic-test-only"});
  store=new Store(":memory:");
  globalThis.fetch=allow;
});
afterEach(()=>{store.db.close();globalThis.fetch=savedFetch;});

test("only complete, unique, high-confidence predicates can publish",()=>{
  assert.deepEqual(verdict({answers:answers.toReversed()}),{publish:true,index:true});
  for(const index of [0,1,2,3,4]) {
    const uncertain=answers.with(index,{...answers[index],probability:0.5});
    assert.deepEqual(verdict({answers:uncertain}),{publish:index===4,index:false});
  }
  for(const invalid of [null,{},[],{answers:answers.slice(1)},{answers:answers.with(1,answers[2])},
    ...[1.1,-1,"0",NaN,null].map(probability=>({answers:[{...answers[0],probability},...answers.slice(1)]})),
    {answers:answers.with(2,{...answers[2],type:"refusal"})}]) assert.throws(()=>verdict(invalid));
});

test("rejects malformed, unconsented or unauthenticated submissions before AI",async()=>{
  let calls=0;
  globalThis.fetch=async()=>{calls++;return allow();};
  for(const patch of [{publish:false},{ai:false},{terms:false},{topic:"__proto__"},{area:"desconocida"},
    {observed:"2026-02-30"},{photo:"/9j/AAAA"},{street:"5551234567"},{summary:"test@example.com"},{secret:"privado"}]) {
    assert.equal((await send({...report,id:randomUUID(),...patch})).status,400);
  }
  assert.equal((await send(report,"")).status,401);
  assert.equal((await send({...report,photo:"x".repeat(1_600_000)})).status,413);
  process.env.MIRACALLE_REPORTS="disabled";
  assert.equal((await send()).status,503);
  assert.equal(calls,0);
  assert.equal(store.list().length,0);
});

test("retries and concurrent requests have one public URL, a scrubbed JPEG and a private receipt",async()=>{
  const photo=(await sharp({create:{width:320,height:240,channels:3,background:"navy"}}).jpeg().withExif({IFD0:{Artist:"PRIVATE"}}).toBuffer()).toString("base64");
  let calls=0;
  globalThis.fetch=async(url,init)=>{
    calls++;
    assert.equal(url,"https://api.openai.com/v1/decisions");
    const body=JSON.parse(String(init?.body));
    assert.equal(body.model,"gpt-6-luna");
    assert.equal(body.questions.length,5);
    assert.equal(body.input[1].content[0].data.tramo,report.street);
    assert.ok(body.input[1].content[1].image_url.startsWith("data:image/jpeg;base64,"));
    assert.ok(!JSON.stringify(body).includes(report.id));
    return allow();
  };
  const results=await Promise.all([send({...report,photo}),send({...report,photo})]);
  assert.equal(results[0].status,200);
  const {path,status}=await receipt(send({...report,photo}));
  assert.ok(path);
  assert.equal(calls,1);
  assert.equal(status,"published");
  assert.deepEqual(store.sitemap().map(c=>c.path),[path]);
  const endpoint="public/casos/"+path.split("/").at(-1);
  const list=await (await req("public/casos","GET",undefined,"")).json() as {items:PublicCase[]};
  assert.equal(list.items.length,1);
  assert.deepEqual(Object.keys(list.items[0]).sort(),["path","title","summary","public_place","topic","published_at","updated_at","robots"].sort());
  const content=await (await req(endpoint)).text();
  for(const secret of [report.id,token,hash(token),photo,"PRIVATE"])assert.ok(!content.includes(secret));
  const html=await (await web(path)).text();
  assert.ok(html.includes('src="/v1/'+endpoint+'/foto"'));
  for(const secret of [report.id,token,hash(token),photo,"PRIVATE"])assert.ok(!html.includes(secret));
  const image=await req(endpoint+"/foto");
  assert.match(image.headers.get("cache-control")!,/no-store/);
  assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).exif,undefined);
  assert.equal((await send({...report,summary:"Observación distinta para el mismo identificador."})).status,409);
  const owner="me/reportes/"+report.id;
  assert.equal((await req(owner,"GET",undefined,other)).status,404);
  assert.equal((await req(owner,"DELETE",undefined,other)).status,404);
  assert.equal((await req(owner,"DELETE")).status,200);
  assert.equal((await receipt(send({...report,photo}))).status,"withdrawn");
  assert.equal((await req(endpoint)).status,404);
  assert.equal((await req(endpoint+"/foto")).status,404);
  assert.equal(store.sitemap().length,0);
  assert.equal(store.list().length,0);
});

test("fail closed and retry on provider errors, do not retain rejected material",async()=>{
  for(const failure of [async()=>Response.json({},{status:429}),async()=>Response.json({answers:[]}),async()=>{throw new Error("timeout");}]) {
    globalThis.fetch=failure;
    assert.equal((await send()).status,503);
    assert.equal(store.list().length,0);
  }
  globalThis.fetch=async()=>Response.json({answers:answers.with(1,{...answers[1],probability:0.25})});
  assert.equal((await receipt(send())).status,"private");
  assert.equal(store.list().length,0);
  assert.ok(!JSON.stringify(store.db.prepare("SELECT * FROM reports").all()).includes(report.street));
});

test("withdrawing during review prevents stale approval",async()=>{
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve;});
  let started!:()=>void;
  const ready=new Promise<void>(resolve=>{started=resolve;});
  globalThis.fetch=async()=>{started();await pending;return allow();};
  const result=send();
  await ready;
  assert.equal((await req("me/reportes/"+report.id,"DELETE")).status,200);
  release();
  assert.equal((await receipt(result)).status,"withdrawn");
  assert.deepEqual(store.sitemap(),[]);
});

test("noindex, user blocking and administrator enforcement use the same publication state",async()=>{
  globalThis.fetch=async()=>Response.json({answers:answers.with(4,{...answers[4],probability:0.4})});
  const {path}=await receipt(send());
  assert.ok(path);
  assert.deepEqual(store.sitemap(),[]);
  assert.equal(store.one(path)?.robots,"noindex,follow");
  const unlisted=await web(path);
  assert.equal(unlisted.status,200);
  assert.match(unlisted.headers.get("X-Robots-Tag")!,/^noindex,follow/);
  assert.ok(!(await (await web("/reportes")).text()).includes(path));
  assert.deepEqual(store.sitemapDays(),[]);
  const url="public/casos/"+path.split("/").at(-1);
  assert.equal((await req(url+"/avisar","POST",{reason:"abuso"},other)).status,200);
  assert.equal((await req(url,"GET",undefined,other)).status,404);
  assert.equal(store.list(hash(other)).length,0);
  assert.equal(store.list().length,1);
  assert.equal((await req("moderacion")).status,401);
  assert.equal((await (await req("moderacion","GET",undefined,admin)).json() as {path:string}[])[0].path,path);
  assert.equal((await req("moderacion","POST",{path,action:"ban"},admin)).status,200);
  assert.equal((await send({...report,id:randomUUID()})).status,403);
  assert.equal((await req(url)).status,404);
});

test("a privacy complaint takes the public copy down immediately",async()=>{
  const {path}=await receipt(send());
  assert.ok(path);
  store.flag(path,hash(other),"privacidad");
  assert.equal(store.one(path),undefined);
  assert.equal(store.sitemap().length,0);
});

test("public pages escape UGC and stop serving reports and media when the service is disabled",async()=>{
  const summary='Falta reparar el paso junto al local "Plaza & Mercado" <oriente>.';
  const {path}=await receipt(send({...report,summary}));
  assert.ok(path);
  const html=await (await web(path)).text();
  assert.ok(html.includes("&lt;oriente&gt;")&&!html.includes("<oriente>"));
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)![1]).description,summary);
  const directory=await (await web("/reportes")).text();
  assert.ok(directory.includes("Plaza &amp; Mercado")&&!directory.includes("<oriente>"));
  const item="public/casos/"+path.split("/").at(-1);
  process.env.MIRACALLE_REPORTS="disabled";
  for(const route of [path,"/reportes","/sitemap-reportes.xml"])assert.equal((await web(route)).status,404);
  for(const route of ["public/casos",item,item+"/foto"])assert.equal((await req(route)).status,404);
  assert.equal((await req("me/reportes/"+report.id,"DELETE")).status,200);
  process.env.MIRACALLE_REPORTS="enabled";
  assert.equal((await web(path)).status,404);
});

test("the paged directory and daily sitemaps contain the same searchable reports",async()=>{
  for(let i=0;i<21;i++)await receipt(send({...report,id:randomUUID(),summary:report.summary+" Tramo "+i},(i+1).toString(16).padStart(64,"0")));
  const paths=store.sitemap().map(row=>row.path);
  assert.equal(paths.length,21);
  const first=await (await web("/reportes")).text(),second=await (await web("/reportes/pagina/2")).text();
  assert.ok(first.includes('rel="next" href="/reportes/pagina/2"'));
  assert.ok(second.includes('rel="prev" href="/reportes"'));
  const found=[...(first+second).matchAll(/<h2><a href="([^"]+)"/g)].map(m=>m[1]).sort();
  assert.deepEqual(found,paths);
  assert.deepEqual(store.sitemapDays().flatMap(d=>store.sitemap(d)).map(a=>a.path).sort(),paths);
  for(const path of ["/reportes/pagina/1","/reportes/pagina/3","/sitemap-reportes-2026-02-31.xml","/reportes/falso"])assert.equal((await web(path)).status,404);
});
