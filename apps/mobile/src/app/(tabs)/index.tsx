import {Image} from "expo-image";
import {router,useFocusEffect} from "expo-router";
import {useCallback,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {byId,featured,notice,percent,orderedMetrics,labels,type Area} from "@miracalle/contracts/places.ts";
import {load} from "@/data";
import {PlacePicker} from "@/picker";
import {Page, Circle, Row, Icon, c, s} from "@/ui";

function AreaRow({area}:{area:Area}){
  const first=orderedMetrics(area)[0];
  return <Pressable testID={"city-"+area.id} accessibilityRole="button" onPress={()=>router.push(area.path)} style={({pressed})=>[s.row,{paddingVertical:15,opacity:pressed?.6:1}]}>
    <View style={s.grow}><Text style={[s.label,{fontSize:18}]}>{area.name}</Text><Text style={s.note}>{area.state}</Text></View>
    <View style={{alignItems:"flex-end"}}><Text style={[s.label,{color:c.blue}]}>{percent(first.value)}</Text><Text style={s.note}>{labels[first.index]}</Text></View><Icon name="next" color={c.muted} size={17}/>
  </Pressable>;
}
export default function Home(){
  const [saved,setSaved]=useState<string[]>([]);
  useFocusEffect(useCallback(()=>setSaved(load("saved",[])),[]));
  const places=[...new Set([...saved,...featured.map(a=>a.id)])].map(id=>byId.get(id)).filter(a=>!!a);
  function open(id:string){
    if(id.startsWith("servicio-"))router.push({pathname:"/servicios",params:{code:id.slice(9)}});
    else if(id.startsWith("censo-"))router.push({pathname:"/entorno",params:{code:id.slice(6)}});
    else router.push(byId.get(id)!.path);
  }
  return <Page testID="explore" actions={<Circle label="Acerca de Miracalle" icon="info" onPress={()=>router.push("/acerca")}/>}>
    <View style={{gap:14}}>
      <Image accessibilityLabel="Ilustración de una calle mexicana con una jacaranda" source={require("../../../assets/calle.webp")} style={{width:"100%",aspectRatio:2.15,borderRadius:22}} contentFit="cover"/>
      <View style={{gap:5}}><Text accessibilityRole="header" style={[s.h1,{fontSize:39,lineHeight:45,letterSpacing:-1.8}]}>Tu calle <Text style={{color:c.blue}}>cuenta.</Text></Text>
        <Text style={s.body}>Conoce los servicios de tu zona y documenta lo que ves en la calle.</Text></View>
      <PlacePicker label="Buscar ciudad o municipio" census="explore" search testID="explore-search" choose={open}/>
    </View>
    <View style={[s.card,{backgroundColor:"#e6eaff",paddingVertical:3,borderWidth:0,gap:0}]}>
      <View style={s.row}>
        <View style={s.grow}><Row testID="explore-map" label="Mapas" detail="Servicios" icon="pin" onPress={()=>router.navigate("/mapa")}/></View>
        <View style={{width:1,height:40,backgroundColor:"#c8d0f4"}}/>
        <View style={[s.grow,{flex:1.12}]}><Row testID="explore-census" label="Municipios" detail="Censo 2020" onPress={()=>router.push("/entorno")}/></View>
      </View>
      <View style={[s.rule,{backgroundColor:"#c8d0f4"}]}/>
      <View style={s.row}>
        <View style={s.grow}><Row testID="explore-services" label="Luz y agua" detail="INEGI · 2024" icon="light" onPress={()=>router.push("/servicios")}/></View>
        <View style={{width:1,height:40,backgroundColor:"#c8d0f4"}}/>
        <View style={[s.grow,{flex:1.12}]}><Row testID="explore-grid" label="Zonas CDMX" detail="2019–2022" onPress={()=>router.push("/zonas")}/></View>
      </View>
    </View>
    <View style={s.group}>
      <Text style={s.h2}>{saved.length?"Tus zonas y otras ciudades":"¿Qué preocupa en cada ciudad?"}</Text>
      <Text style={s.note}>Problema más mencionado por adultos entre diez temas de servicios. INEGI · ENSU, septiembre de 2026.</Text>
      <View style={[s.card,{gap:0,paddingVertical:0}]}>{places.map((a,i)=><View key={a.id}>{i>0&&<View style={s.rule}/>}<AreaRow area={a}/></View>)}</View>
    </View>
    <View style={[s.card,{backgroundColor:"#ffedbd",borderWidth:0,gap:0}]}>
      <Text style={s.h2}>Antes de mudarte</Text>
      <Row label="Comparar dos zonas" detail="Ciudades, municipios y colonias" icon="compare" onPress={()=>router.navigate("/comparar")}/>
      <Row label="Dónde reportar" detail="Consulta los canales oficiales" icon="book" onPress={()=>router.push("/guias")}/>
    </View>
    <Text style={s.note}>{notice}</Text>
  </Page>;
}
