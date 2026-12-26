import toluca from "../../packages/data/toluca/articles.json";
import metepec from "../../packages/data/metepec/articles.json";
import mexico from "../../packages/data/mexico/articles.json";

export type Bar={label:string;value:number;display:string;detail?:string;url?:string};
export type Desk="mexico"|"toluca"|"metepec";
type Topic="Agua"|"Obra pública"|"Alfeñique"|"Empresas"|"Auditorías"|"Presupuesto"|"Transparencia"|"Trenes"|"Servicios";
export type Article={
  desk:Desk;slug:string;date:string;topic:Topic;
  mark:string;title:string;description:string;headline:string;lede:string;
  figures:{value:string;label:string}[];
  sections:{title:string;text:string[]}[];
  chart:{title:string;type:"plazos"|"montos";contracts?:string[]}|{title:string;items:Bar[]};
  contracts:string[];pending?:string[];
  evidence?:{text:string;table?:boolean;page:number;url:string}[];
  questions:string[];caveat:string;sources:{label:string;url:string}[];
};
const books={mexico,toluca,metepec};
export const deskNames:Record<Desk,string>={mexico:"México",toluca:"Toluca",metepec:"Metepec"};
export const articles=(Object.keys(books) as Desk[]).flatMap(desk=>books[desk].articles.map(a=>({...a,desk}) as unknown as Article));
export const contractNames:Record<string,string>={...mexico.names,...toluca.names,...metepec.names};
export const tones:Record<Topic,string>={"Agua":"#a7ebd3","Obra pública":"#ffce57","Alfeñique":"#d8c6ff","Empresas":"#ffd8b6",
  "Auditorías":"#ffb9ae","Presupuesto":"#bcdcff","Transparencia":"#d5e8a0","Trenes":"#d8c6ff","Servicios":"#ffd8b6"};
