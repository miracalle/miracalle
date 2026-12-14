import {Image} from "expo-image";
import {router} from "expo-router";
import {Alert, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Path, Svg} from "react-native-svg";
import {icons,type IconName} from "@miracalle/contracts/icons.ts";
import {type ReactNode} from "react";

export const c={paper:"#fffaf0",ink:"#141d42",blue:"#183dc7",muted:"#555b70",line:"#e4dfd3",white:"#fff",amber:"#ffbf42",pale:"#e9eeff",red:"#a53521",mint:"#d8efdc"};
export const s=StyleSheet.create({
  body:{fontFamily:"DM",color:c.ink,fontSize:16,lineHeight:23},
  note:{fontFamily:"DM",color:c.muted,fontSize:14,lineHeight:20},
  label:{fontFamily:"DMB",color:c.ink,fontSize:16,lineHeight:22},
  h1:{fontFamily:"DMX",color:c.ink,fontSize:35,lineHeight:39,letterSpacing:-1.5},
  h2:{fontFamily:"DMX",color:c.ink,fontSize:22,lineHeight:27,letterSpacing:-.6},
  tag:{fontFamily:"DMB",fontSize:12,letterSpacing:1.1,color:c.blue,textTransform:"uppercase"},
  field:{backgroundColor:c.white,paddingHorizontal:15,paddingVertical:13,borderWidth:1,borderColor:"#bfc2cf",borderRadius:14,color:c.ink,fontFamily:"DM",fontSize:16,minHeight:50},
  card:{backgroundColor:c.white,borderRadius:20,borderWidth:1,borderColor:c.line,padding:17,gap:10},
  row:{flexDirection:"row",alignItems:"center",gap:10},
  between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},
  group:{gap:10},section:{gap:14},rule:{height:1,backgroundColor:c.line},grow:{flex:1},
  link:{fontFamily:"DMB",fontSize:15,color:c.blue}, wrap:{flexDirection:"row",flexWrap:"wrap",gap:8},
});
export function Icon({name,size=22,color=c.ink,filled=false}:{name:IconName;size?:number;color?:string;filled?:boolean}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}><Path d={icons[name]} fill={filled?color:"none"} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
}
type ActionProps={label:string;onPress:()=>void;icon?:IconName;testID?:string;disabled?:boolean};
export function Button({label,icon,onPress,testID,disabled,kind="main",style}:ActionProps & {kind?:"main"|"light"|"plain"|"danger";style?:ViewStyle}) {
  const color=kind==="main"?c.white:kind==="danger"?c.red:c.blue;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.row,{opacity:disabled?.45:pressed?.65:1,justifyContent:"center",minHeight:48,borderRadius:15,paddingHorizontal:kind==="plain"?0:14,paddingVertical:11,backgroundColor:kind==="main"?c.blue:kind==="light"?c.pale:kind==="danger"?"#fff1e9":"transparent"},style]}>
    {icon&&<Icon name={icon} color={color} size={20}/>}<Text style={[s.label,{color,flexShrink:1,textAlign:"center"}]}>{label}</Text>
  </Pressable>;
}
export function Circle({label,icon="next",onPress,testID,selected=false}:ActionProps&{selected?:boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID} onPress={onPress} style={({pressed})=>({width:44,height:44,alignItems:"center",justifyContent:"center",borderRadius:22,backgroundColor:pressed||selected?c.pale:c.white,borderWidth:1,borderColor:c.line})}><Icon name={icon} color={selected?c.blue:c.ink} filled={selected}/></Pressable>;
}
export function Chip({label,selected,onPress,testID}:{label:string;selected:boolean;onPress:()=>void;testID?:string}) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={{borderRadius:24,paddingHorizontal:15,paddingVertical:10,justifyContent:"center",minHeight:44,backgroundColor:selected?c.blue:c.white,borderWidth:1,borderColor:selected?c.blue:c.line}}>
    <Text style={[s.label,{color:selected?c.white:c.ink,fontSize:15}]}>{label}</Text></Pressable>;
}
export function Brand(){
  return <View style={[s.row,{gap:6}]}><Image source={require("../assets/mark.png")} style={{width:33,height:36}}/><Text style={{color:c.ink,fontFamily:"DMX",fontSize:27,letterSpacing:-1.45}}>Miracalle</Text></View>;
}
export function Page({children,back=false,title,actions,testID}:{children?:ReactNode;back?:boolean;title?:string;actions?:ReactNode;testID?:string}){
  const insets=useSafeAreaInsets();
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:c.paper,paddingTop:insets.top}} enabled={testID==="compose"} behavior="padding" keyboardVerticalOffset={12}>
    <ScrollView testID={testID} style={s.grow} automaticallyAdjustKeyboardInsets={testID!=="compose"} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingTop:10,paddingBottom:32+(back?insets.bottom:0),paddingHorizontal:20,gap:22,width:"100%",maxWidth:710,alignSelf:"center"}}>
    {(back||title||actions)&&<View style={s.between}>
      {back?<Circle label="Volver" icon="back" onPress={()=>router.canGoBack()?router.back():router.replace("/")}/>:title?<Text accessibilityRole="header" style={[s.h1,s.grow]}>{title}</Text>:<Brand/>}
      {actions}
    </View>}
    {back&&title&&<Text accessibilityRole="header" style={s.h1}>{title}</Text>}
    {children}
    </ScrollView>
  </KeyboardAvoidingView>;
}
export function Row({label,detail,icon,testID,onPress}:ActionProps & {detail?:string}){
  return <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={({pressed})=>[s.row,{paddingVertical:13,opacity:pressed?.55:1,minHeight:48}]}>
    {icon&&<Icon name={icon} color={c.blue}/>}<View style={s.grow}><Text style={s.label}>{label}</Text>{detail&&<Text style={s.note}>{detail}</Text>}</View>
    <Icon name="next" size={18} color={c.muted}/></Pressable>;
}
export function open(url:string){
  Linking.openURL(url).catch(()=>Alert.alert("No se pudo abrir el enlace",url));
}
export function Source({url,title}:{url:string;title:string}){
  return <Pressable accessibilityRole="link" style={[s.row,{minHeight:44}]} onPress={()=>open(url)}><Text style={[s.link,{flexShrink:1}]}>{title}</Text><Icon name="external" color={c.blue} size={16}/></Pressable>;
}
export function Bar({value,color=c.blue}:{value:number;color?:string}){
  return <View style={{backgroundColor:"#ebeef4",height:9,borderRadius:5}}><View style={{backgroundColor:color,width:`${value}%`,height:9,borderRadius:5}}/></View>;
}
