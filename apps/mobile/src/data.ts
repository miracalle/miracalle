import Storage from "expo-sqlite/kv-store";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import type { Report, Receipt } from "@miracalle/contracts/reports.ts";

const origin=process.env.EXPO_PUBLIC_SITE_URL||"https://miracalle.mx";
export const site = origin && (/^https:\/\/[a-z0-9.-]+$/.test(origin) || (__DEV__ && /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2):\d+$/.test(origin))) ? origin : "https://miracalle.mx";
export const community=process.env.EXPO_PUBLIC_COMMUNITY==="enabled";
export type Local = Report & {id:string; receipt?:Receipt; pending?:boolean};
export function load<T>(key:string,empty:T):T{
  const raw=Storage.getItemSync(key);
  return raw?JSON.parse(raw):empty;
}
export const save=(key:string,value:unknown)=>Storage.setItemSync(key,JSON.stringify(value));
export const localReport=(id:string)=>load<Local|undefined>("case:"+id,undefined);
export function storeReport(item:Local){
  save("case:"+item.id,item);
}
export function removeReport(id:string){
  Storage.removeItemSync("case:"+id);
}
export function mine(){
  return Storage.getAllKeysSync().filter(key=>key.startsWith("case:")).map(key=>{
    const {photo,...rest}=load<Local>(key,{} as Local);
    return rest;
  }).sort((a,b)=>b.observed.localeCompare(a.observed));
}
export function toggle(key:string,id:string) {
  const current=load<string[]>(key,[]);
  const next=current.includes(id)?current.filter(v=>v!==id):[id,...current];
  save(key,next);
  return next;
}
function credential(){
  const saved=SecureStore.getItem("miracalle-token");
  if(saved) return saved;
  const token=Array.from(Crypto.getRandomBytes(32),b=>b.toString(16).padStart(2,"0")).join("");
  SecureStore.setItem("miracalle-token",token,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
  return token;
}
export async function api<T>(path:string, method="GET", body?:unknown):Promise<T>{
  if(!community) throw new Error("Los envíos no están habilitados.");
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),25_000);
  try{
    const response=await fetch(site+"/v1/"+path,{method,headers:path==="estado"?undefined:{Authorization:"Bearer "+credential(),"Content-Type":"application/json"},
      body:body?JSON.stringify(body):undefined,signal:controller.signal,redirect:"error"});
    if(!response.ok) {
      const error=await response.json().catch(()=>null);
      throw new Error(error?.error||"No se pudo completar la solicitud.");
    }
    return await response.json();
  }finally{clearTimeout(timeout);}
}
export const today=()=>{
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
};
