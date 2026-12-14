import {Tabs} from "expo-router/js-tabs";
import {Icon,c} from "@/ui";

export default function Layout() {
  return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:c.blue,tabBarInactiveTintColor:c.muted,
    tabBarLabelStyle:{fontFamily:"DMB",fontSize:12},tabBarStyle:{backgroundColor:c.white,borderTopColor:c.line},
    tabBarHideOnKeyboard:true}}>
    {([["index","Explorar","home"],["mapa","Mapa","pin"],["comparar","Comparar","compare"],["reportar","Reportar","camera"],["actividad","Actividad","activity"]] as const).map(([name,title,icon])=>
      <Tabs.Screen key={name} name={name} options={{title,tabBarButtonTestID:"tab-"+name,tabBarIcon:({focused})=><Icon name={icon} color={focused?c.blue:c.muted} size={23}/>}}/>)}
  </Tabs>;
}
