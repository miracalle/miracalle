import {Accuracy,getCurrentPositionAsync,getForegroundPermissionsAsync,getLastKnownPositionAsync} from "expo-location";
import type {ReadDevice} from "@miracalle/contracts/start-location.ts";

export const deviceLocation:ReadDevice=async()=>{
  if(!(await getForegroundPermissionsAsync()).granted)return;
  const recent=await getLastKnownPositionAsync({maxAge:60_000,requiredAccuracy:500});
  if(recent)return recent.coords;
  return (await getCurrentPositionAsync({accuracy:Accuracy.Balanced,mayShowUserSettingsDialog:false})).coords;
};
