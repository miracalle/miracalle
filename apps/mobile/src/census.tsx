import {ScrollView,View,Text,Pressable} from "react-native";
import {amenities,extents,measure,urbanPercent,type UrbanArea} from "@miracalle/contracts/urban.ts";
import {format} from "@miracalle/contracts/places.ts";
import {Bar,Chip,c,s} from "@/ui";

type PickerProps={selected:number;choose:(i:number)=>void};
export function ExtentPicker({selected,choose}:PickerProps){
  return <View style={[s.row,{gap:5,alignItems:"stretch"}]}>
    {["Todas","1 o más","Parcial","Ninguna"].map((label,i)=><Pressable accessibilityRole="button" key={i}
      accessibilityLabel={extents[i].label} testID={"extent-"+i} accessibilityState={{selected:selected===i}} onPress={()=>choose(i)}
      style={{flex:1,borderRadius:12,minHeight:44,padding:4,justifyContent:"center",alignItems:"center",
        backgroundColor:selected===i?c.blue:c.white,borderWidth:1,borderColor:selected===i?c.blue:c.line}}>
      <Text style={[s.label,{fontSize:14,color:selected===i?c.white:c.ink}]}>{label}</Text>
    </Pressable>)}
  </View>;
}

export function CensusReadout({row,extent,topic,secondary=false}:{row:UrbanArea;extent:number;topic:number;secondary?:boolean}){
  const {n,count,value}=measure(row,topic,extent);
  return <View style={{gap:5}}>
    <View style={s.between}>
      <Text style={[s.label,s.grow]}>{row.name} · {row.code}</Text><Text style={s.label}>{urbanPercent(value)}</Text>
    </View>
    {value!==null&&<Bar value={value} color={secondary?"#e56422":c.blue}/>}
    <Text style={s.note}>{n?format(count)+" de "+format(n)+" manzanas clasificadas":row.blocks?"Resultado sin especificar":"Sin manzanas en el archivo"}</Text>
  </View>;
}

export function CensusPicker({selected,choose}:PickerProps){
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>
    {amenities.map((field,i)=><Chip key={field.id} label={field.label} selected={selected===i}
      testID={"census-topic-"+i} onPress={()=>choose(i)}/>)}
  </ScrollView>;
}

export function CensusDefinition({extent}:{extent:number}){
  return <Text style={s.note}>Vialidades · {extents[extent].label}</Text>;
}
