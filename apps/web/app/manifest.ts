import type {MetadataRoute} from "next";

export const dynamic="force-static";
export default function manifest():MetadataRoute.Manifest{
  return {
    id:"/",name:"Miracalle · Servicios urbanos",short_name:"Miracalle",lang:"es-MX",
    description:"Explora mapas de servicios urbanos, compara zonas de México y encuentra dónde reportar.",
    start_url:"/",scope:"/",display:"standalone",background_color:"#fffcf4",theme_color:"#183dc7",
    categories:["utilities","lifestyle"],
    icons:[
      {src:"/previews/icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
      {src:"/previews/icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
      {src:"/previews/maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"},
    ],
    shortcuts:[
      {name:"Mapa por zona de CDMX",url:"/mapa/cdmx/solicitudes"},
      {name:"Mapa nacional",url:"/mapa/mexico"},
      {name:"Comparar zonas",url:"/comparar"},
      {name:"Dónde reportar",url:"/guias"},
    ],
  };
}
