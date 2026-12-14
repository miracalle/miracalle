import historic from "./town-index.json" with {type:"json"};
import changes from "./service-names.json" with {type:"json"};
import {normalize} from "./places.ts";
import {regionFor,regionMatches,searchTowns} from "./urban.ts";

const names=new Map(historic.map(row=>[row.code,row.name]));
for(const [code,name] of Object.entries(changes))names.set(code,name);
export const serviceDirectory=Array.from(names,([code,name])=>({code,name,aliases:[]}));
const item=(r:{code:string;name:string})=>({id:r.code,title:r.name+", "+regionFor(r.code)!.name+" · "+r.code});
export const serviceMatches=(query:string)=>searchTowns(serviceDirectory,query).map(item);

export function servicePlaces(query:string,region=""){
  const term=normalize(query);
  const states=regionMatches(term);
  if(term)return [...states,...serviceMatches(term)];
  if(!region)return states;
  const towns=serviceDirectory.filter(r=>r.code.startsWith(region))
    .sort((a,b)=>a.name.localeCompare(b.name,"es-MX")||a.code.localeCompare(b.code));
  return [...towns.map(item),...states];
}
