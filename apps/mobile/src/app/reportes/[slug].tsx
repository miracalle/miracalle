import {useCallback,useState} from "react";
import {Alert,View,Text,Share} from "react-native";
import {Image} from "expo-image";
import {useLocalSearchParams,router,useFocusEffect} from "expo-router";
import type {CaseDetail} from "@miracalle/contracts/reports.ts";
import {byId} from "@miracalle/contracts/places.ts";
import {api,site} from "@/data";
import {Button,Page,c,s} from "@/ui";

export default function CasePage(){
  const {slug}=useLocalSearchParams<{slug:string}>();
  const [item,setItem]=useState<CaseDetail>();
  const [message,setMessage]=useState("Consultando reporte…");
  const endpoint="public/casos/"+encodeURIComponent(slug);
  useFocusEffect(useCallback(()=>{
    let active=true;
    setItem(undefined);
    if(!/^[a-z0-9-]{1,160}$/.test(slug)){setMessage("Reporte no disponible.");return;}
    api<CaseDetail>(endpoint).then(result=>{if(active)setItem(result);}).catch(()=>{if(active)setMessage("Reporte no disponible. Comprueba tu conexión o vuelve más tarde.");});
    return ()=>{active=false;};
  },[endpoint,slug]));
  async function flag(reason:string){
    try{
      await api(endpoint+"/avisar","POST",{reason});
      setItem(undefined);
      setMessage(reason==="bloquear"?"Bloqueaste al autor.":"Recibimos tu aviso y ocultamos los reportes del autor.");
    }catch{Alert.alert("No pudimos guardar el aviso","Vuelve a intentarlo o escribe a soporte@miracalle.mx.");}
  }
  if(!item) return <Page back><Text style={s.body}>{message}</Text></Page>;
  return <Page back>
    <Text style={s.tag}>Reporte vecinal · {item.observed}</Text><Text style={s.h1}>{item.title}</Text>
    {item.hasPhoto&&<Image source={{uri:site+"/v1/"+endpoint+"/foto"}} cachePolicy="none" contentFit="contain" accessibilityLabel={"Foto aportada sobre "+item.title} style={{width:"100%",height:260,backgroundColor:c.white}}/>}
    <Text style={s.body}>{item.summary}</Text>
    <Text style={s.note}>Revisión automática de publicación. No hay verificación independiente ni acuse de una autoridad.</Text>
    <Button label="Compartir enlace" icon="share" onPress={()=>void Share.share({message:site+item.path})}/>
    <Button label={"Ver "+item.public_place} kind="light" onPress={()=>router.push(byId.get(item.area)!.path)}/>
    <View style={s.card}>
      <Text style={s.label}>¿Hay un problema?</Text>
      <Text style={s.note}>Al avisar también ocultarás las publicaciones de este autor en tu dispositivo.</Text>
      <Button label="Avisar sobre contenido o autor" icon="flag" kind="danger" onPress={()=>Alert.alert("Motivo del aviso","Si contiene datos personales se retirará de inmediato.",[
        {text:"Datos personales",onPress:()=>void flag("privacidad")},{text:"Abuso o contenido ofensivo",onPress:()=>void flag("abuso")},{text:"Cancelar",style:"cancel"}
      ])}/>
      <Button label="Bloquear al autor" kind="plain" onPress={()=>void flag("bloquear")}/>
    </View>
  </Page>;
}
