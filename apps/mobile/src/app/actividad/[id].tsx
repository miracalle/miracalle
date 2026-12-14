import {Alert,Share,Text,View} from "react-native";
import {router,useLocalSearchParams} from "expo-router";
import {useState} from "react";
import {Image} from "expo-image";
import {categories,reportText,statuses,uuid,type Receipt} from "@miracalle/contracts/reports.ts";
import {api,localReport,storeReport,removeReport,save} from "@/data";
import {Page,Button,s} from "@/ui";

export default function Detail(){
  const {id}=useLocalSearchParams<{id:string}>();
  const [item,setItem]=useState(()=>uuid.test(id)?localReport(id):undefined);
  const [busy,setBusy]=useState(false);
  if(!item) return <Page back title="Reporte no disponible"/>;
  const {receipt,pending}=item;
  const message=!pending&&!receipt?reportText(item):undefined;
  const change=async(method:string)=>{
    setBusy(true);
    try{
      const result=await api<Receipt>("me/reportes/"+id,method);
      const next={...item,receipt:result,pending:result.status==="reviewing"};
      storeReport(next);setItem(next);
    }catch{Alert.alert("No se confirmó el cambio","Revisa tu conexión. Conservamos la referencia para volver a consultar.");}
    finally{setBusy(false);}
  };
  function discard(){removeReport(id);router.back();}
  return <Page back title={categories[item.topic]}>
    <View style={s.card}>
      <Text style={s.tag}>{receipt?statuses[receipt.status]:pending?"Por confirmar":"Borrador privado"}</Text>
      <Text style={s.h2}>{item.street}</Text><Text style={s.note}>{item.observed}</Text>
      {item.photo&&<Image source={{uri:"data:image/jpeg;base64,"+item.photo}} cachePolicy="none" contentFit="contain" style={{height:200}} accessibilityLabel="Tu foto local"/>}
      <Text style={s.body}>{item.summary}</Text>
      <Text style={s.note}>Sin entrega a una autoridad. La referencia de Miracalle no es un folio oficial.</Text>
    </View>
    {receipt?.status==="private"&&<Text style={s.body}>La revisión automática no confirmó que el contenido fuera apto para difusión. Tu copia se conserva aquí. Puedes pedir una revisión a soporte.</Text>}
    {(receipt||pending)&&<Text selectable style={s.note}>Referencia de Miracalle · {id}</Text>}
    {receipt?.path&&<Button label="Abrir ficha pública" onPress={()=>router.push(receipt.path!)}/>}
    {(!receipt||pending)&&<Button testID="draft-edit" label={pending?"Reintentar con el mismo reporte":"Editar borrador"} disabled={busy} onPress={()=>{save("edit-id",id);router.replace("/reportar");}}/>}
    {message&&<View style={s.group}>
      <Button label="Compartir texto" testID="draft-share" kind="light" icon="share" onPress={()=>void Share.share({message}).catch(()=>Alert.alert("No se pudo abrir el menú para compartir"))}/>
      <Text style={s.note}>Elige a quién enviar el tema, la zona, la calle, la fecha y la descripción. La foto se queda en la app.</Text>
    </View>}
    {(pending||receipt?.status==="published")?<><Button label="Actualizar estado" disabled={busy} kind="light" onPress={()=>void change("GET")}/>
      <Button label="Retirar de Miracalle" disabled={busy} kind="danger" onPress={()=>Alert.alert("¿Retirar el reporte?","Se quitarán la ficha y su foto. Tu copia local se conservará.",[{text:"Cancelar",style:"cancel"},{text:"Retirar",style:"destructive",onPress:()=>void change("DELETE")}])}/></>:
      <Button label="Eliminar copia local" testID="draft-delete" kind="danger" onPress={()=>Alert.alert("¿Eliminar de este dispositivo?","No podrás recuperar el texto ni la foto.",[{text:"Cancelar",style:"cancel"},{text:"Eliminar",style:"destructive",onPress:discard}])}/>}
  </Page>;
}
