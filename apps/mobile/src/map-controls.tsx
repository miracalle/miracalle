import {Pressable,ScrollView,Text,View} from "react-native";
import {archiveTopics,palette} from "@miracalle/contracts/map.ts";
import {estimate,periodName,periods,latest,shortName,type Period} from "@miracalle/contracts/surveys.ts";
import {counts,labels,format,percent,type Area} from "@miracalle/contracts/places.ts";
import {Chip,s,c} from "@/ui";

export function Legend({values,title}:{values:number[];title:string}){
  return <View style={{gap:5}}>
    <Text style={s.note}>{title}</Text>
    <View style={s.row}>{values.map((v,i)=><View key={i} style={[s.grow,{gap:2}]}>
      <View style={{height:9,backgroundColor:palette[i],borderRadius:4}}/>
      <Text style={[s.note,{fontSize:12}]}>{format(v)}{i===values.length-1?"+":""}</Text>
    </View>)}</View>
  </View>;
}
export function TopicPicker({topic,choose,history=false}:{topic:number;choose:(i:number)=>void;history?:boolean}){
  const options=history?archiveTopics.map(k=>counts[k]):labels;
  const order=history?[1,3,0,2,4,5,6,7]:[1,5,0,9,3,4,6,7,8,2];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
    {order.map(i=><Chip key={i} testID={"map-topic-"+i} label={options[i]} selected={topic===i} onPress={()=>choose(i)}/>)}
  </ScrollView>;
}

type DateProps={area:Area;topic:number;period?:Period;choose:(value:Period)=>void};
export function QuarterPicker({area,topic,period=latest,choose}:DateProps){
  return <View style={[s.row,{gap:5,alignItems:"stretch"}]}>
      {periods.map(p=>{
        const selected=p===period;
        const tone=selected?c.white:c.ink;
        const metric=estimate(area,topic,p);
        const low=metric.precision==="baja";
        return <Pressable key={p} accessibilityRole="button" accessibilityState={{selected}} testID={"quarter-"+p}
          accessibilityLabel={periodName(p)+", "+(low?"Precisión baja":percent(metric.value))}
          onPress={()=>choose(p)} style={{flex:1,alignItems:"center",justifyContent:"center",paddingVertical:8,borderRadius:12,
            borderColor:selected?c.blue:c.line,borderWidth:1,backgroundColor:selected?c.blue:c.white,minHeight:50}}>
          <Text style={[s.note,{fontSize:12,lineHeight:17,color:tone,textAlign:"center"}]}>{shortName(p)}</Text>
          <Text style={[s.label,{fontSize:14,lineHeight:20,color:tone,textAlign:"center"}]}>{low?"Baja":percent(metric.value)}</Text>
        </Pressable>;
      })}
  </View>;
}
