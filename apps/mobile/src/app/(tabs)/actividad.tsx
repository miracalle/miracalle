import {useState,useCallback} from "react";
import {Text,View} from "react-native";
import {router,useFocusEffect} from "expo-router";
import {categories,statuses} from "@miracalle/contracts/reports.ts";
import {byId} from "@miracalle/contracts/places.ts";
import {mine,community} from "@/data";
import {Cases} from "@/cases";
import {Button,Icon,Page,Row,c,s} from "@/ui";

export default function Activity(){
  const [reports,setReports]=useState<ReturnType<typeof mine>>([]);
  useFocusEffect(useCallback(()=>setReports(mine()),[]));
  return <Page title="Actividad" testID="activity">
    <View style={s.group}>
      <Text style={s.h2}>Mis reportes</Text>
      {reports.length===0?<View style={[s.card,{padding:22,gap:14}]}>
        <Icon name="camera" color={c.blue} size={34}/><Text style={s.label}>{community?"Aquí verás tus borradores y envíos.":"Aquí verás tus borradores privados."}</Text>
        <Text style={s.body}>Puedes empezar sin foto y completar los detalles cuando estés en un lugar seguro.</Text>
        <Button label="Crear un reporte" onPress={()=>router.navigate("/reportar")}/>
      </View>:reports.map(item=><View style={[s.card,{paddingVertical:4}]} key={item.id}>
        <Row label={categories[item.topic]+" · "+(item.street||byId.get(item.area)?.name||"Sin ubicación")} detail={(item.receipt?statuses[item.receipt.status]:item.pending?"Por confirmar":"Borrador privado")+" · "+item.observed}
          onPress={()=>{router.push("/actividad/"+item.id);}}/>
      </View>)}
    </View>
    <Cases/>
    <Row label="Ayuda, términos y privacidad" onPress={()=>router.push("/acerca")} icon="info"/>
  </Page>;
}
