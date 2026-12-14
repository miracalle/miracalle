import {Stack} from "expo-router/stack";
import {StatusBar} from "expo-status-bar";
import {useFonts} from "expo-font";
import {useEffect} from "react";
import * as SplashScreen from "expo-splash-screen";
import {c} from "@/ui";

void SplashScreen.preventAutoHideAsync();
export default function Layout(){
  const [loaded,error]=useFonts({
    DM:require("@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf"),
    DMB:require("@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf"),
    DMX:require("@expo-google-fonts/dm-sans/900Black/DMSans_900Black.ttf"),
  });
  useEffect(()=>{if(loaded||error) SplashScreen.hide();},[loaded,error]);
  if(!loaded&&!error) return null;
  return <><StatusBar style="dark"/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:c.paper}}}/></>;
}
