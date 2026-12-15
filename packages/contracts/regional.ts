import proj4 from "proj4";
import {contains,overlaps,within,type Camera,type Point,type Box} from "./streets.ts";
import grids from "./service-grid.json" with {type:"json"};
import country from "./mexico.json" with {type:"json"};
import {regions} from "./urban.ts";
import {municipalSummary,serviceCuts,serviceLink,serviceTone,serviceTopics,serviceValue} from "./services.ts";
import {serviceMap} from "./service-maps.ts";
import {serviceGroups} from "./service-data.ts";
import refs from "./references.json" with {type:"json"};
import type {LocationFix} from "./start-location.ts";

// INEGI Marco Geoestadístico 2024, EPSG:6372. One camera unit represents 100 m.
const projection=proj4("+proj=lcc +lat_0=12 +lon_0=-102 +lat_1=17.5 +lat_2=29.5 +x_0=2500000 +y_0=0 +ellps=GRS80 +units=m +no_defs");
const areaIds=new Map(country.points.map(p=>[p.code.slice(0,5),p.id]));
areaIds.set("15025","chalco");
const sheets=regions.flatMap(region=>{
  const scale=grids[region.code as keyof typeof grids]/100;
  const towns=new Map(serviceGroups[region.code].map(town=>[town.code,town]));
  return serviceMap(region).parts.map(({code,path,box})=>{
    const {name,values}=municipalSummary(towns.get(code)!);
    const [left,top,width,height]=box.map(v=>v*scale);
    const bounds:Box=[left,top,left+width,top+height];
    return {code,path,scale,bounds,name,state:region.name,values,area:areaIds.get(code),
      x:left+width/2,y:top+height/2,link:(topic:number)=>serviceLink(region,{code,topic})};
  });
});
type Town=typeof sheets[number];
const paths=new WeakMap<Town,number[][][]>();
function inside(town:Town,p:Point){
  if(!within(p.x,p.y,town.bounds))return false;
  let rings=paths.get(town);
  if(!rings){
    // The atlas generator emits Mx y followed by relative line segments and Z.
    rings=town.path.split("M").slice(1).map(ring=>{
      const numbers=ring.slice(0,-1).replace("l"," ").split(" ").map(Number);
      const points:number[][]=[];
      let x=0,y=0;
      for(let i=0;i<numbers.length;i+=2){
        x+=numbers[i];y+=numbers[i+1];
        points.push([x*town.scale,y*town.scale]);
      }
      return points;
    });
    paths.set(town,rings);
  }
  let hit=false;
  for(const ring of rings)if(contains(ring,p))hit=!hit;
  return hit;
}

const cuts=serviceTopics.map((_,i)=>serviceCuts(i,true));
const regional={
  topics:serviceTopics,source:refs.municipalFrame.url,publication:refs.government.url,
  visible:(box:Box)=>sheets.filter(town=>overlaps(town.bounds,box)),
  at:(point:Point)=>sheets.find(town=>inside(town,point)),
  color:(town:Town,topic:number)=>serviceTone(town.values[topic],cuts[topic]),
  value:(town:Town,topic:number)=>serviceValue(town.values[topic],topic),
};
export type Regional=typeof regional;
export function regionalCamera({longitude,latitude}:LocationFix,estimated:boolean):Camera|undefined{
  const [east,north]=projection.forward([longitude,latitude]);
  const origin={x:east/100,y:-north/100};
  const town=regional.at(origin);
  if(!town)return;
  const [l,t,r,b]=town.bounds;
  const scale=Math.min(1.65,Math.max(.35,270/Math.max(r-l,b-t)));
  const topic=town.values.findIndex(v=>v!==null);
  return {...origin,regional,scale,indicator:Math.max(0,topic),...(estimated?{estimated}:{origin})};
}
