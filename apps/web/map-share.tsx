"use client";
import {useEffect, useState} from "react";
import Icon from "./icon";

export function useMapView<T>(initial:T,parse:(hash:string)=>T|undefined){
  const [view,set]=useState(initial);
  useEffect(()=>{
    const sync=()=>{const next=parse(window.location.hash);if(next!==undefined)set(next);};
    sync();
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[parse]);
  return [view,set] as const;
}

export function CopyMap({path}:{path:string}){
  const [notice,show]=useState<{path:string;copied:boolean}>();
  async function copy(){
    try{
      await navigator.clipboard.writeText(new URL(path,window.location.origin).href);
      show({path,copied:true});
    }catch{show({path,copied:false});}
  }
  return <div className="map-share">
    <button type="button" className="arrow" onClick={copy}><Icon name="share" size={18}/>Copiar enlace a esta vista</button>
    <div role="status">{notice?.path===path&&(notice.copied?"Enlace copiado.":<a href={path}>Selecciona o mantén pulsado este enlace para copiarlo</a>)}</div>
  </div>;
}
